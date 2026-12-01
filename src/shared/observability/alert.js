#!/usr/bin/env node
"use strict";
/**
 * Tell a person: the one way every part of MyCity sends an alert (SYSTEM_ARCHITECTURE §11,
 * docs/runbooks/monitoring.md §2).
 *
 *   const { send } = require("./alert");
 *   await send("MyCity backup FAILED ...", { webhook, whatsapp });
 *
 * Three channels, any or all:
 *   mail       HEALTH_ALERT_TO, copying HEALTH_ALERT_CC: the people the health watch mails, from
 *              staging and production (observability/alert-mail.js; docs/guides/system-health.md §6).
 *              A function the caller hands in, since sending it needs the app: the API and the
 *              worker pass mailAlert; a server's tool gets one from channelsFromFile, which hands
 *              the message to the environment's own release (mailVia below)
 *   webhook    ALERT_WEBHOOK_URL: a Slack or Google Chat incoming webhook, POSTed {"text": ...}
 *   whatsapp   ALERT_WHATSAPP_URLS: one link per person, separated by spaces, each a GET link of a
 *              WhatsApp gateway with {text} where the message goes, e.g. CallMeBot:
 *              https://api.callmebot.com/whatsapp.php?phone=+2348031234567&apikey=123456&text={text}
 *              Any gateway that sends with one GET link fits (TextMeBot and the like).
 *
 * Used by the API and the worker (observability/error-reporter.js), and with no other file of the
 * repository by the nightly backup and the restore drill on the server (provisioning installs this
 * file as /srv/mycity/bin/mycity-alert) and by the uptime probe in GitHub. So it requires nothing
 * outside Node itself.
 *
 *   mycity-alert --settings=/srv/mycity/prod/shared/.env "text"     the server's tools
 *        --subject="..."    the mail's subject (else the text's first line, up to its first colon)
 *        --report           mail only: a routine report (the night's backup, Sunday's drill), which
 *                           never goes to WhatsApp or the webhook
 *   ALERT_WEBHOOK_URL=... ALERT_WHATSAPP_URLS=... mycity-alert "text"
 *
 * Rules:
 *  - it never throws and never prints a link or an address: the links carry API keys;
 *  - a WhatsApp message is cut to 900 characters (a gateway's link has a length limit, and a
 *    phone screen is small) and at most 5 go to each person per 10 minutes from one process, so a
 *    burst of faults cannot get a free gateway to block the number; the webhook takes the full text;
 *  - at most 5 alert mails leave one process in 10 minutes, so a burst of faults cannot use up the
 *    mailbox's hourly sending limit that payslips and invitations share;
 *  - a link without {text}, or not https, is skipped and reported, not guessed at.
 */
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");

const WHATSAPP_MAX_CHARS = 900;
const WHATSAPP_PER_WINDOW = 5;
const WHATSAPP_WINDOW_MS = 10 * 60 * 1000;
const MAIL_PER_WINDOW = 5;
const SUBJECT_MAX_CHARS = 100;
const TIMEOUT_MS = 10000;
/** How long a release has to send one alert mail: a slow mail server's greeting, then the message. */
const MAIL_TIMEOUT_MS = 60000;
/**
 * All a tool lends the release besides the environment's settings: where programs are, the
 * locale, and a private relay's certificate authority. Nothing else of a shell's environment
 * (a DATABASE_URL, say) can reach the release and point it somewhere else.
 */
const PASSED_ON = ["PATH", "HOME", "LANG", "LC_ALL", "TZ", "NODE_EXTRA_CA_CERTS"];

const sentAt = new Map(); // link → recent send times, this process only

/** The WhatsApp links in a setting, with the ones that cannot work named (by position). */
function parseWhatsapp(value) {
  const links = [];
  const problems = [];
  String(value || "")
    .split(/\s+/)
    .filter(Boolean)
    .forEach((link, i) => {
      if (!/^https:\/\//.test(link))
        problems.push(`WhatsApp link ${i + 1} is not https`);
      else if (!link.includes("{text}"))
        problems.push(`WhatsApp link ${i + 1} has no {text}`);
      else links.push(link);
    });
  return { links, problems };
}

/** The message as WhatsApp will get it: at most 900 characters, then URL-encoded. */
function whatsappText(text) {
  const t = String(text);
  const cut =
    t.length > WHATSAPP_MAX_CHARS
      ? `${t.slice(0, WHATSAPP_MAX_CHARS - 1)}…`
      : t;
  return encodeURIComponent(cut);
}

/**
 * A mail's subject from its alert: the first line up to its first colon, at most 100 characters,
 * starting "MyCity" so the inbox says where it came from.
 */
function subjectOf(text) {
  const first = String(text).split("\n")[0].split(": ")[0].trim();
  const named = /^MyCity\b/.test(first) ? first : `MyCity ${first}`;
  return named.length > SUBJECT_MAX_CHARS
    ? `${named.slice(0, SUBJECT_MAX_CHARS - 1)}…`
    : named;
}

/** Why a send failed, in a few words: a code where there is one, never a whole server answer. */
function reasonOf(err) {
  if (err && err.name === "TimeoutError") return "no answer";
  return String((err && (err.code || err.message)) || err).slice(0, 120);
}

function underCap(key, now, max = WHATSAPP_PER_WINDOW) {
  const recent = (sentAt.get(key) || []).filter(
    (t) => now - t < WHATSAPP_WINDOW_MS,
  );
  if (recent.length >= max) {
    sentAt.set(key, recent);
    return false;
  }
  recent.push(now);
  sentAt.set(key, recent);
  return true;
}

/**
 * Send one alert on every channel that is set.
 * @param {string} text
 * @param {{webhook?: string, whatsapp?: string,
 *          mail?: ((m: {subject: string, text: string}) => Promise<{skipped?: string}>) | null,
 *          subject?: string, fetchImpl?: typeof fetch, now?: number}} [channels]
 *   mail resolves { skipped } when there is nobody to mail, and rejects when the mail was not sent
 * @returns {Promise<{sent: number, failed: string[], skipped: string[]}>} never rejects
 */
async function send(
  text,
  {
    webhook = "",
    whatsapp = "",
    mail = null,
    subject = "",
    fetchImpl = fetch,
    now = Date.now(),
  } = {},
) {
  const out = { sent: 0, failed: [], skipped: [] };
  const jobs = [];
  if (mail) {
    if (!underCap("mail", now, MAIL_PER_WINDOW)) {
      out.skipped.push(`mail: more than ${MAIL_PER_WINDOW} in 10 minutes`);
    } else {
      jobs.push(
        Promise.resolve()
          .then(() =>
            mail({ subject: subject || subjectOf(text), text: String(text) }),
          )
          .then((r) =>
            r && r.skipped
              ? out.skipped.push(`mail: ${r.skipped}`)
              : (out.sent += 1),
          )
          .catch((e) => out.failed.push(`mail: ${reasonOf(e)}`)),
      );
    }
  }
  if (webhook) {
    jobs.push(
      fetchImpl(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: String(text) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
        .then((r) =>
          r.ok
            ? (out.sent += 1)
            : out.failed.push(`webhook answered ${r.status}`),
        )
        .catch((e) =>
          out.failed.push(
            `webhook: ${e.name === "TimeoutError" ? "no answer" : "unreachable"}`,
          ),
        ),
    );
  }
  const { links, problems } = parseWhatsapp(whatsapp);
  out.skipped.push(...problems);
  links.forEach((link, i) => {
    if (!underCap(link, now)) {
      out.skipped.push(
        `WhatsApp ${i + 1}: more than ${WHATSAPP_PER_WINDOW} in 10 minutes`,
      );
      return;
    }
    jobs.push(
      fetchImpl(link.split("{text}").join(whatsappText(text)), {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
        .then((r) =>
          r.ok
            ? (out.sent += 1)
            : out.failed.push(`WhatsApp ${i + 1} answered ${r.status}`),
        )
        .catch((e) =>
          out.failed.push(
            `WhatsApp ${i + 1}: ${e.name === "TimeoutError" ? "no answer" : "unreachable"}`,
          ),
        ),
    );
  });
  await Promise.all(jobs);
  return out;
}

/**
 * Every KEY=value line of a settings file, the value exactly as written: the .env files use no
 * quotes, and a secret may hold a # (systemd's EnvironmentFile and backup.sh read them the same
 * way; Node's --env-file and dotenv would cut the value there).
 */
function settingsIn(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

/**
 * The mail channel for a tool outside any release (the backup, the drill): the environment's own
 * release sends it, `<env>/current/src/shared/observability/alert-mail.js` beside `<env>/shared/.env`,
 * run as the tool's user with that file's settings as its environment. It answers on its last line
 * of stderr and by its exit code: 0 mailed, 3 nobody to mail, anything else not mailed.
 * @param {string} file the environment's .env, /srv/mycity/<env>/shared/.env
 */
function mailVia(file, { timeoutMs = MAIL_TIMEOUT_MS } = {}) {
  const release = path.resolve(path.dirname(file), "..", "current");
  const script = path.join(
    release,
    "src",
    "shared",
    "observability",
    "alert-mail.js",
  );
  return ({ subject, text }) =>
    new Promise((resolve, reject) => {
      if (!fs.existsSync(script)) {
        resolve({ skipped: "its release has no alert-mail.js yet" });
        return;
      }
      let settings;
      try {
        settings = settingsIn(fs.readFileSync(file, "utf8"));
      } catch {
        resolve({ skipped: "its settings file cannot be read" });
        return;
      }
      const child = spawn(process.execPath, [script, `--subject=${subject}`], {
        cwd: release,
        // The file's settings and nothing else, as a unit's EnvironmentFile gives them; the
        // release's own .env is not read over them.
        env: {
          ...Object.fromEntries(
            PASSED_ON.filter((k) => process.env[k] !== undefined).map((k) => [
              k,
              process.env[k],
            ]),
          ),
          ...settings,
          MYCITY_SKIP_DOTENV: "1",
          LOG_LEVEL: "silent",
        },
        stdio: ["pipe", "ignore", "pipe"],
      });
      let err = "";
      child.stderr.on("data", (d) => {
        err = (err + d).slice(-2000);
      });
      const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
      child.on("error", (e) => {
        clearTimeout(timer);
        reject(e);
      });
      child.on("close", (code, signal) => {
        clearTimeout(timer);
        const said = err
          .split("\n")
          .filter((l) => l.startsWith("alert-mail: "))
          .pop();
        const line = said ? said.slice("alert-mail: ".length) : "";
        if (code === 0) resolve({});
        else if (code === 3) resolve({ skipped: line || "nobody to mail" });
        else
          reject(
            new Error(signal ? "no answer" : line || `alert-mail exited ${code}`),
          );
      });
      child.stdin.on("error", () => {}); // a release that exits before reading: its code says why
      child.stdin.end(String(text));
    });
}

/** The channels of an environment, from its file of KEY=value lines (its .env). */
function channelsFromFile(file) {
  let settings;
  try {
    settings = settingsIn(fs.readFileSync(file, "utf8"));
  } catch {
    return { webhook: "", whatsapp: "", mail: null };
  }
  return {
    webhook: settings.ALERT_WEBHOOK_URL || "",
    whatsapp: settings.ALERT_WHATSAPP_URLS || "",
    mail: mailVia(file),
  };
}

/** One line for a log saying what happened, without any link. */
function summary(r) {
  if (!r.sent && !r.failed.length && !r.skipped.length)
    return "no alert channel set: nobody was told";
  return [
    `alert sent to ${r.sent} channel(s)`,
    ...r.failed.map((f) => `failed: ${f}`),
    ...r.skipped.map((s) => `skipped: ${s}`),
  ].join("; ");
}

async function main(argv) {
  const valueOf = (flag) => {
    const a = argv.find((x) => x.startsWith(flag));
    return a ? a.slice(flag.length) : null;
  };
  const fileArg = valueOf("--settings=");
  const report = argv.includes("--report");
  const text = argv
    .filter((a) => !/^--(settings=|subject=|report$)/.test(a))
    .join(" ")
    .trim();
  if (!text) {
    console.error(
      'usage: mycity-alert [--settings=<.env>] [--subject="..."] [--report] "text"',
    );
    return 2;
  }
  const channels = fileArg
    ? channelsFromFile(fileArg)
    : {
        webhook: process.env.ALERT_WEBHOOK_URL || "",
        whatsapp: process.env.ALERT_WHATSAPP_URLS || "",
      };
  const subject = valueOf("--subject=") || "";
  const r = await send(
    text,
    report ? { mail: channels.mail, subject } : { ...channels, subject },
  );
  console.log(summary(r));
  return r.sent > 0 && !r.failed.length ? 0 : 1;
}

if (require.main === module)
  main(process.argv.slice(2)).then((code) => process.exit(code));

function __reset() {
  sentAt.clear();
}

module.exports = {
  send,
  parseWhatsapp,
  whatsappText,
  subjectOf,
  settingsIn,
  channelsFromFile,
  mailVia,
  summary,
  WHATSAPP_MAX_CHARS,
  __reset,
};
