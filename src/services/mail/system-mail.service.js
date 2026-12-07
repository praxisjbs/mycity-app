"use strict";
/**
 * System mail: the messages the system sends by itself (invites, password resets,
 * "your payslip is ready", interview invitations). Not the Mailbox module (M1), which
 * is each person's own work email.
 *
 *   await systemMail.send({
 *     to: { name: "Ada Obi", email: "ada@mycityapp.io" },
 *     template: "payslip-ready",                         // templates/email/payslip-ready.html
 *     data: { period: "2026-10-01" },                     // checked against its declared variables
 *     attachments: [{ document_id: payslip.document_id }, ics.attachment(invite)],
 *   });
 *
 * Only ever called from an outbox handler or a job, after the change that caused it has
 * committed (README §6.4); a request never waits on SMTP, and a rolled-back save never
 * sends anything.
 *
 * Transport: the system sender on Settings · Integrations (shared/integrations/settings.js:
 * saved there, else SMTP_* and MAIL_* in the server file; docs/guides/integrations.md §6.3),
 * read at each message, so a new password or server applies at once: the SMTP transport is
 * rebuilt when the settings change and the old one closed.
 *  - Set up: real delivery over SMTP, STARTTLS required (`starttls`, 587) or TLS from the
 *    first byte (`tls`, 465). Staging sends real mail too (A4), marked: the subject starts
 *    "[STAGING]" and the message carries a red banner, so nobody mistakes a test offer
 *    letter for a real one.
 *    Before handing a message to the relay, each recipient domain is checked
 *    (deliverability/route-check.js): a relay that hosts the domain's website but not its
 *    mail would keep the message in a local mailbox and report success, so that send
 *    fails with MAIL_ROUTE_TRAPPED instead.
 *  - Not set up, on a laptop or in CI (config MAIL_UNSET "capture"): nothing leaves the
 *    machine. Messages are kept in memory (captured()) for tests and logged at debug.
 *  - Not set up, on staging or production (MAIL_UNSET "hold"): send() throws MailNotSetUpError
 *    (code MAIL_NOT_SET_UP) before anything is rendered, and the job puts itself back until
 *    mail is set up (guide §6.8). Nothing is faked and nothing is lost (A4).
 *
 * Paced: at most the sender's hourly limit of recipients in any 60 minutes
 * (services/mail/pace.js). Over it, send() throws MailPacedError (code MAIL_PACED) before
 * anything goes out, and the job that called it postpones itself until a slot frees. A server
 * that says its own sending limit is used up is read the same way, for an hour.
 * Every message that reached the server is counted (shared/integrations/usage.js).
 *
 * Paused: IT can pause system mail on the System Sender (docs/guides/integrations.md §6.15).
 * Until it is resumed send() throws MailPausedError (code MAIL_PAUSED) before anything is
 * rendered, except for WHILE_PAUSED: invitations and password resets, a person's only way in,
 * and IT's own test. Each caller decides what paused mail becomes: a notice is pushed instead,
 * a digest is dropped, anything else waits in its queue until Resume.
 *
 * Never deliverable: an address at a name reserved so that it can never take mail (RFC 2606 and
 * RFC 6761: `.test`, `.example`, `.invalid`, `.localhost`, `example.com`, `.net`, `.org`), such as
 * the staging seed's invented `@example.test` candidates, is never handed to a mail server: the
 * server would only bounce it back to the sender. It is left off the message and logged as not
 * sent; a message with nobody else on its To line is not sent at all (`not_sent` names them).
 * Captured mail (nothing set up) keeps every address, so tests still read what was written.
 *
 * Refused: an address the server refuses for good (a 5xx to RCPT TO: no such mailbox, a domain
 * that takes no mail) is kept on the System Sender's Refused Addresses
 * (shared/integrations/refusals.js) and send() throws MailRefusedError (code MAIL_REFUSED),
 * which its caller records as done, never tried again. Mail accepted for an address takes it
 * off that list.
 *
 * Rendering is the same engine as documents (shared/documents/render.js): escaped values,
 * house formats, the subject a template too, inside templates/email/layout.html. A plain
 * text part is derived from the HTML for clients that want one. The header carries the White
 * Logo from Settings · Organisation when there is one, sent inside the message (cid:) so a
 * reader sees it without loading anything; otherwise the company's name.
 */
const nodemailer = require("nodemailer");
const { config } = require("../../config/env");
const { logger } = require("../../config/logger");
const { pool: defaultPool } = require("../../config/db");
const { render, renderMarkdown } = require("../../shared/documents/render");
const templates = require("../../shared/templates/template-store");
const variables = require("../../shared/templates/variables");
const storage = require("../storage/storage.service");
const routeCheck = require("./deliverability/route-check");
const pace = require("./pace");
const integrations = require("../../shared/integrations/settings");
const usage = require("../../shared/integrations/usage");
const refusals = require("../../shared/integrations/refusals");

const EMAIL_RE = /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/;

/** Names that can never take mail (RFC 2606, RFC 6761), and any name under them. */
const NEVER_DELIVERED = /(^|\.)(test|example|invalid|localhost)$|(^|\.)example\.(com|net|org)$/;

/** Whether an address (a string, or { address }) is at a name that can never take mail. */
function neverDelivered(a) {
  const email = String(typeof a === "string" ? a : a.address || a.email || "");
  const domain = email.slice(email.lastIndexOf("@") + 1).trim().toLowerCase().replace(/\.+$/, "");
  return NEVER_DELIVERED.test(domain);
}

/**
 * The addresses a mail server is handed: those at a reserved name are taken off and named in
 * `dropped`, so they are logged as not sent rather than bounced.
 * @param {Array<string|{address: string}>} to @param {Array<string|{address: string}>|undefined} cc
 */
function deliverable(to, cc) {
  const name = (a) => (typeof a === "string" ? a : a.address);
  const dropped = [...to, ...(cc || [])].filter(neverDelivered).map(name);
  const keep = (list) => list && list.filter((a) => !neverDelivered(a));
  const ccKept = keep(cc);
  return { to: keep(to), cc: ccKept && ccKept.length ? ccKept : undefined, dropped };
}

/** What send() answers when nobody on the To line can take mail: nothing reached a server. */
function notSent(template, dropped) {
  logger.info({ template, to: dropped }, "system mail not sent: a reserved address that never takes mail");
  return { message_id: null, accepted: [], rejected: [], not_sent: dropped };
}
const MAX_RECIPIENTS = 50;
const CAPTURE_LIMIT = 200;

/**
 * The templates that go out while system mail is paused (docs/guides/integrations.md §6.15):
 * an invitation and a password reset, without which nobody can get in, and Send Test Email,
 * which is how IT checks the sender before resuming.
 */
const WHILE_PAUSED = new Set(["user-invite", "password-reset", "integration-test"]);

/**
 * A server saying its own sending limit is used up, not that the address is wrong: cPanel's
 * "has exceeded the max emails per hour", a sending quota, a rate limit.
 */
const OVER_LIMIT = /(emails|messages|recipients) per hour|sending (limit|quota|rate)|rate limit/i;
const HOUR_MS = 60 * 60 * 1000;

/** The SMTP transport and the settings it was built from, so a change builds a new one. */
let transport = null;
let transportFor = null;
let capturing = null;
const captured = [];

/** Mail held on a server where nothing is set up (guide §6.8). */
class MailNotSetUpError extends Error {
  constructor() {
    super("system mail is not set up: Settings, Integrations, System Sender");
    this.name = "MailNotSetUpError";
    this.code = "MAIL_NOT_SET_UP";
  }
}

/** System mail paused on Settings · Integrations (guide §6.15). */
class MailPausedError extends Error {
  constructor() {
    super("system mail is paused: Settings, Integrations, System Sender");
    this.name = "MailPausedError";
    this.code = "MAIL_PAUSED";
  }
}

/**
 * The mail server refused every recipient for good (guide §6.16). Its message names no
 * address, so every refusal is one fault; `rejected` holds them.
 */
class MailRefusedError extends Error {
  constructor({ rejected, smtpCode, reply }) {
    super("system mail: the mail server refused the recipient");
    this.name = "MailRefusedError";
    this.code = "MAIL_REFUSED";
    this.rejected = rejected;
    this.smtpCode = smtpCode;
    this.reply = reply;
  }
}

/**
 * A permanent refusal of the addresses themselves: a 5xx to RCPT TO for every recipient,
 * not a server over its own sending limit. Null for anything else.
 */
function refusalOf(err) {
  if (!err || err.code !== "EENVELOPE") return null;
  const code = Number(err.responseCode) || 0;
  const reply = String(err.response || "");
  if (code < 500 || code > 599 || OVER_LIMIT.test(reply)) return null;
  const rejected = (Array.isArray(err.rejected) ? err.rejected : []).map(String).filter(Boolean);
  return rejected.length ? { rejected, smtpCode: code, reply: reply.slice(0, 300) } : null;
}

/** The server says its own hourly limit is used up: wait an hour, as at our own limit. */
const overLimit = (err) => Boolean(err) && OVER_LIMIT.test(String(err.response || ""));

/** The system sender in use, or null. */
const senderSettings = () => integrations.of("mail_sender");

/**
 * A refusal as System Health keeps it (guide §6.16): one warning for every refused address,
 * counted on Faults and never pushed; the addresses themselves are on Refused Addresses.
 * @param {MailRefusedError} err
 * @param {{queue: string, template: string}} where
 */
function reportRefused(err, { queue, template }) {
  require("../../shared/observability/error-reporter").report(err, {
    origin: "worker",
    severity: "warning",
    route: `job ${queue}`,
    extra: { template, smtp_code: err.smtpCode || null, refused: (err.rejected || []).length },
  });
}

/** Is system mail paused (guide §6.15)? Only invitations, resets and the test email go out. */
async function paused() {
  const s = await senderSettings();
  return Boolean(s && s.paused_at);
}

/**
 * nodemailer's options for a sender's settings. `password` null: no sign-in (the test's
 * first step, or a relay that takes none).
 */
function smtpOptions(v, password, { pool = false } = {}) {
  return {
    host: v.host,
    port: v.port,
    secure: v.security === "tls",
    requireTLS: v.security !== "tls",
    tls: { servername: v.host },
    auth: v.username && password !== null ? { user: v.username, pass: password || "" } : undefined,
    pool,
    maxConnections: 3,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: pool ? 60_000 : 15_000,
  };
}

/** A fingerprint of what the transport depends on; the password only as a hash. */
function fingerprintOf(s) {
  const v = s.values;
  const hash = require("node:crypto").createHash("sha256").update(String(s.secrets.password || "")).digest("hex");
  return [v.host, v.port, v.security, v.username || "", hash].join("|");
}

/** The transport for the settings in use; rebuilt, and the old one closed, when they change. */
async function getTransport() {
  const s = await senderSettings();
  if (!s) {
    if (config.MAIL_UNSET !== "capture") throw new MailNotSetUpError();
    if (!capturing) capturing = nodemailer.createTransport({ jsonTransport: true });
    return { transport: capturing, settings: null };
  }
  const fp = fingerprintOf(s);
  if (!transport || transportFor !== fp) {
    if (transport) transport.close();
    transport = nodemailer.createTransport(smtpOptions(s.values, s.secrets.password, { pool: true }));
    transportFor = fp;
  }
  return { transport, settings: s };
}

/**
 * Settings · Integrations' test of a sender, before or after it is saved: reach the
 * server (TLS as configured) and, with a password, sign in. One connection, closed after.
 * Throws nodemailer's error; integrations.testers.js names it.
 * @param {{host: string, port: number, security: string, username?: string|null}} values
 * @param {string|null} password  null: connect only
 */
async function verifyWith(values, password) {
  const t = nodemailer.createTransport(smtpOptions(values, password));
  try {
    await t.verify();
  } finally {
    t.close();
  }
}

function addressList(value) {
  const list = (Array.isArray(value) ? value : [value])
    .filter(Boolean)
    .map((a) => (typeof a === "string" ? { email: a } : a));
  for (const a of list) {
    if (!EMAIL_RE.test(String(a.email || "").trim()))
      throw new Error(`system mail: "${a.email}" is not an email address`);
  }
  if (list.length > MAX_RECIPIENTS)
    throw new Error(
      `system mail: at most ${MAX_RECIPIENTS} recipients per message`,
    );
  return list.map((a) =>
    a.name
      ? {
          name: String(a.name).replace(/[\r\n"]/g, ""),
          address: a.email.trim(),
        }
      : a.email.trim(),
  );
}

/** Plain text from the rendered HTML: links kept as "text (url)", tags dropped. */
/** HTML entities back to the characters they stand for (&amp; last, so "&amp;lt;" stays "&lt;"). */
function plainText(s) {
  return String(s)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function textOf(html) {
  return String(html)
    .replace(/<(style|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|h[1-6]|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/^[ \t]+/gm, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The content id of the header's logo inside a message. */
const LOGO_CID = "brand-logo@mycityapp.io";

/**
 * Render a template to { subject, html, text } without sending (preview in Settings, tests).
 * @param {{query: Function}} db
 * @param {string} key
 * @param {object} data
 * @param {{recipient?: object, org?: object, inline?: boolean}} [ctx]
 *   inline  the header's logo as a part of the message (`inline` lists it), not a data: URL
 */
async function renderEmail(
  db,
  key,
  data,
  { recipient = null, org = null, inline = false } = {},
) {
  const checked = variables.parseData("email", key, data);
  const t = await templates.current(db, "email", key);
  const staging = config.APP_ENV === "staging";
  const profile =
    org || (await require("../../shared/documents/generate").orgProfile(db));
  const white = profile.logo_white || null;
  const values = {
    ...checked,
    org: {
      ...profile,
      display_name: profile.display_name || profile.name || "MyCity App",
      logo_white: white && {
        src: inline ? `cid:${LOGO_CID}` : white.data,
        width: white.width,
        height: white.height,
      },
    },
    recipient,
    staging,
    today: require("../../shared/time/lagos").today(),
  };
  // A subject is a header, not HTML: rendered (which escapes), then read back to its plain text,
  // so "Sales & Revenue" arrives as typed. The layout's <title> escapes it once again for the page.
  const subject = plainText(render(t.subject || t.title || "MyCity App", values))
    .replace(/\s+/g, " ")
    .trim();
  const body = t.format === "markdown" ? renderMarkdown(t.body, values) : render(t.body, values);
  const html = render(
    templates.layout("email").body,
    { ...values, subject },
    { body },
  );
  return {
    subject: staging ? `[STAGING] ${subject}` : subject,
    html,
    text: textOf(html),
    template_version: t.version,
    inline:
      inline && white
        ? [{ filename: "logo.png", content: white.buffer, contentType: "image/png", cid: LOGO_CID }]
        : [],
  };
}

async function attachmentsOf(db, list) {
  const out = [];
  for (const a of list || []) {
    if (a.document_id) {
      const { rows } = await db.query(
        "SELECT storage_key, mime, original_name, render_status, scan_status FROM document WHERE document_id = $1",
        [a.document_id],
      );
      const d = rows[0];
      if (!d)
        throw new Error(
          `system mail: document ${a.document_id} does not exist`,
        );
      if (
        d.render_status === "pending" ||
        d.scan_status === "pending" ||
        d.scan_status === "infected" ||
        d.scan_status === "refused"
      ) {
        throw new Error(
          `system mail: document ${a.document_id} is not ready to attach`,
        );
      }
      out.push({
        filename: a.filename || d.original_name,
        content: await storage.get(d.storage_key),
        contentType: d.mime,
      });
    } else if (a.filename && a.content !== undefined) {
      out.push({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      });
    } else {
      throw new Error(
        "system mail: an attachment is { document_id } or { filename, content }",
      );
    }
  }
  return out;
}

/**
 * Send one message.
 * @param {{to: object|object[], cc?: object|object[], template: string, data?: object,
 *          recipient?: object, attachments?: object[], reply_to?: string, db?: object}} msg
 *   recipient  what {{ recipient.* }} reads (first_name for "Dear Ada"); defaults to the first `to`
 * @returns {Promise<{message_id: string, accepted: string[], rejected: string[]}>}
 */
async function send(msg) {
  const db = msg.db || defaultPool;
  const listed = addressList(msg.to);
  if (listed.length === 0) throw new Error("system mail: no recipient");
  const listedCc = msg.cc ? addressList(msg.cc) : undefined;
  const first = Array.isArray(msg.to) ? msg.to[0] : msg.to;
  const recipient =
    msg.recipient || (typeof first === "object" ? first : { email: first });
  const { transport: t, settings } = await getTransport();
  // Paused comes first: the caller's fallback (a pushed notice) must run whoever the mail is for.
  if (settings && settings.paused_at && !WHILE_PAUSED.has(msg.template)) throw new MailPausedError();
  // A real server is never handed an address that can never take mail; captured mail keeps them.
  const { to, cc, dropped } = settings ? deliverable(listed, listedCc) : { to: listed, cc: listedCc, dropped: [] };
  if (to.length === 0) return notSent(msg.template, dropped);
  if (dropped.length) logger.info({ template: msg.template, to: dropped }, "system mail: left off a reserved address that never takes mail");
  const sender = settings ? settings.values : null;
  const recipients = to.length + (cc ? cc.length : 0);
  // A relay that hosts a recipient's domain but not its mail would accept the message and
  // keep it in a local mailbox: fail loudly instead (code MAIL_ROUTE_TRAPPED). Domains whose
  // mailboxes are on the relay (the sender's local domains, MyCity's own) are delivered there.
  if (sender)
    await routeCheck.assertRoutable({
      smtpHost: sender.host,
      to: [...to, ...(cc || [])].map((a) =>
        typeof a === "string" ? a : a.address,
      ),
      localDomains: sender.local_domains,
    });
  const rendered = await renderEmail(db, msg.template, msg.data || {}, {
    recipient,
    inline: true,
  });
  if (sender) {
    const slot = await pace.reserve(recipients, { limit: sender.per_hour || 0 });
    if (!slot.ok) throw new pace.MailPacedError(slot.wait_ms);
  }
  let info;
  try {
    info = await t.sendMail({
      from: sender ? sender.from : config.MAIL_FROM,
      replyTo: msg.reply_to || (sender ? sender.reply_to : config.MAIL_REPLY_TO) || undefined,
      to,
      cc,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      attachments: [...rendered.inline, ...(await attachmentsOf(db, msg.attachments))],
      headers: {
        "X-MyCity-Template": `${msg.template}@${rendered.template_version}`,
        "Auto-Submitted": "auto-generated",
      },
    });
  } catch (err) {
    if (sender)
      usage.record("mail_sender", "send", {
        ok: false,
        units: recipients,
        error_code: require("./smtp-errors").stepCodeOf(err),
      });
    const refused = sender ? refusalOf(err) : null;
    if (refused) {
      await refusals.record({ emails: refused.rejected, template: msg.template, smtp_code: refused.smtpCode, reply: refused.reply }, { db });
      throw new MailRefusedError(refused);
    }
    if (sender && overLimit(err)) throw new pace.MailPacedError(HOUR_MS);
    throw err;
  }
  if (sender) {
    usage.record("mail_sender", "send", { ok: true, units: recipients });
    await refusals.accepted((info.accepted || []).map(String), { db });
    // Some recipients refused while others took it: theirs are kept, the message went.
    const rejected = (info.rejected || []).map(String);
    if (rejected.length) {
      const why = (info.rejectedErrors || [])[0] || {};
      await refusals.record(
        { emails: rejected, template: msg.template, smtp_code: Number(why.responseCode) || null, reply: why.response || null },
        { db },
      );
    }
  }
  if (!sender) {
    captured.push({
      template: msg.template,
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    if (captured.length > CAPTURE_LIMIT) captured.shift();
    logger.debug(
      { template: msg.template, to },
      "system mail captured (no sender set up)",
    );
  }
  return {
    message_id: info.messageId,
    accepted: (info.accepted || []).map(String),
    rejected: (info.rejected || []).map(String),
  };
}

/** How long sendPlain waits for the saved settings before it uses the server file's. */
const PLAIN_SETTINGS_MS = 3000;

/**
 * The sender for sendPlain: the one in use when the database answers in time, else the
 * server file's, else null. The health watch mails when the database itself may be what is
 * down, so it never waits on it for long.
 */
async function plainSender() {
  let timer;
  try {
    return await Promise.race([
      senderSettings(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("settings not read in time")), PLAIN_SETTINGS_MS);
      }),
    ]);
  } catch {
    const file = require("../../shared/integrations/providers").get("mail_sender").fromFile(config);
    return file ? { source: "file", values: file.values, secrets: file.secrets, unreadable: [] } : null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Send a plain-text message with no template and no database: the one sender for mail
 * that must go out when the database itself may be down, which is the server's health
 * watch (scripts/ops/health-brief.js) and the alerts (shared/observability/alert-mail.js),
 * and nothing else. The system sender saved on Settings ·
 * Integrations when the database answers, else the server file's SMTP_* and MAIL_* lines,
 * which is why those stay in the file (docs/guides/integrations.md §6.2). Its own connection,
 * closed after; the same route check and pacing as send() (without Redis, pacing counts in
 * this process); the subject is marked [STAGING] on staging as every system mail's is.
 * @param {{to: string|string[], cc?: string|string[], subject: string, text: string,
 *          attachments?: Array<{filename: string, content: string|Buffer, contentType?: string}>}} msg
 * @returns {Promise<{message_id: string, accepted: string[], rejected: string[]}>}
 */
async function sendPlain(msg) {
  const listed = addressList(msg.to);
  if (listed.length === 0) throw new Error("system mail: no recipient");
  const listedCc = msg.cc && [].concat(msg.cc).length ? addressList(msg.cc) : undefined;
  const s = await plainSender();
  if (!s && config.MAIL_UNSET !== "capture") throw new MailNotSetUpError();
  const sender = s ? s.values : null;
  const { to, cc, dropped } = sender ? deliverable(listed, listedCc) : { to: listed, cc: listedCc, dropped: [] };
  if (to.length === 0) return notSent("plain", dropped);
  const all = [...to, ...(cc || [])].map((a) => (typeof a === "string" ? a : a.address));
  if (sender) {
    await routeCheck.assertRoutable({ smtpHost: sender.host, to: all, localDomains: sender.local_domains });
    const slot = await pace.reserve(all.length, { limit: sender.per_hour || 0 });
    if (!slot.ok) throw new pace.MailPacedError(slot.wait_ms);
  }
  const subject = `${config.APP_ENV === "staging" ? "[STAGING] " : ""}${String(msg.subject).replace(/\s+/g, " ").trim()}`;
  if (!capturing) capturing = nodemailer.createTransport({ jsonTransport: true });
  const t = sender ? nodemailer.createTransport(smtpOptions(sender, s.secrets.password)) : capturing;
  let info;
  try {
    info = await t.sendMail({
      from: sender ? sender.from : config.MAIL_FROM,
      replyTo: (sender ? sender.reply_to : config.MAIL_REPLY_TO) || undefined,
      to,
      cc,
      subject,
      text: String(msg.text),
      attachments: (msg.attachments || []).map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })),
      headers: { "X-MyCity-Template": "plain", "Auto-Submitted": "auto-generated" },
    });
  } finally {
    if (sender) t.close();
  }
  if (!sender) {
    captured.push({ template: "plain", to, cc, subject, html: null, text: String(msg.text), attachments: msg.attachments || [] });
    if (captured.length > CAPTURE_LIMIT) captured.shift();
  }
  return {
    message_id: info.messageId,
    accepted: (info.accepted || []).map(String),
    rejected: (info.rejected || []).map(String),
  };
}

/** Messages kept instead of sent (nothing set up, on a laptop or in CI). Tests only. */
function capturedMail() {
  return captured.slice();
}

function __reset() {
  captured.length = 0;
  if (transport) transport.close();
  transport = null;
  transportFor = null;
  capturing = null;
}

/** Readiness: the sender in use answers and accepts our login; held mail when none is set up. */
async function health() {
  let s;
  try {
    s = await senderSettings();
  } catch (err) {
    return { status: "degraded", error: String(err.code || err.message).slice(0, 120) };
  }
  if (!s)
    return config.MAIL_UNSET === "capture"
      ? { status: "up", mode: "captured" }
      : { status: "degraded", mode: "not_set_up", error: "not set up: mail is held" };
  // Paused on purpose: degraded, which keeps the release ready, and Status says why.
  if (s.paused_at) return { status: "degraded", mode: "paused", paused_at: s.paused_at };
  try {
    const { transport: t } = await getTransport();
    await t.verify();
    const out = { status: "up", mode: "smtp" };
    if (s.values.per_hour) {
      out.sent_last_hour = await pace.usage();
      out.per_hour = s.values.per_hour;
    }
    return out;
  } catch (err) {
    return {
      status: "degraded",
      error: String(err.code || err.message).slice(0, 120),
    };
  }
}

module.exports = {
  send,
  sendPlain,
  paused,
  renderEmail,
  textOf,
  capturedMail,
  health,
  verifyWith,
  smtpOptions,
  refusalOf,
  neverDelivered,
  reportRefused,
  WHILE_PAUSED,
  MailNotSetUpError,
  MailPausedError,
  MailRefusedError,
  __reset,
};
