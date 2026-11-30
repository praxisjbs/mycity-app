"use strict";
/**
 * An alert by mail, to HEALTH_ALERT_TO, copying HEALTH_ALERT_CC: the people the server's health
 * watch mails (docs/guides/system-health.md §6, Alerts mail the same people).
 *
 *   const { mailAlert } = require("./alert-mail");
 *   await mailAlert({ subject, text });            the API and the worker (error-reporter.js)
 *
 *   node src/shared/observability/alert-mail.js --subject="..." < text
 *       run from a release (`/srv/mycity/<env>/current`), with the environment's settings as its
 *       environment, for the server's tools that live outside one (the backup, the drill):
 *       alert.js's mailVia runs it so. By hand, `mycity-alert --report` does the same.
 *
 * It sends through system mail's plain sender (services/mail/system-mail.service.js sendPlain),
 * which needs neither the database nor Redis, since an alert matters most when one of them is
 * what is down. Only staging and production mail; a laptop or CI never sends an alert.
 *
 * The command prints one line on stderr, `alert-mail: ...`, never an address or a secret, and
 * exits 0 mailed, 3 nobody to mail (not a server, or HEALTH_ALERT_TO empty), 1 not mailed,
 * 2 used wrongly.
 */

const MAILS_FROM = new Set(["staging", "production"]);

/** Addresses in a setting, separated by commas, semicolons or spaces. */
function addresses(value) {
  return String(value || "")
    .split(/[\s,;]+/)
    .map((a) => a.trim())
    .filter(Boolean);
}

/** Whether this environment mails its alerts: a server, with somebody to mail. */
function mails(config) {
  return MAILS_FROM.has(config.APP_ENV) && addresses(config.HEALTH_ALERT_TO).length > 0;
}

/**
 * Mail one alert.
 * @param {{subject: string, text: string}} msg
 * @returns {Promise<{mailed: number} | {skipped: string}>} rejects when the mail was not sent
 */
async function mailAlert({ subject, text }, { config, sendPlain } = {}) {
  const cfg = config || require("../../config/env").config;
  if (!MAILS_FROM.has(cfg.APP_ENV)) return { skipped: `${cfg.APP_ENV} never mails an alert` };
  const to = addresses(cfg.HEALTH_ALERT_TO);
  if (!to.length) return { skipped: "HEALTH_ALERT_TO is empty" };
  const cc = addresses(cfg.HEALTH_ALERT_CC);
  const send = sendPlain || require("../../services/mail/system-mail.service").sendPlain;
  await send({ to, cc: cc.length ? cc : undefined, subject, text });
  return { mailed: to.length + cc.length };
}

async function readAll(stream) {
  let text = "";
  for await (const chunk of stream) text += chunk;
  return text;
}

/** The command. Returns its exit code. */
async function main(argv, input, { say, ...deps } = {}) {
  const tell = say || ((line) => process.stderr.write(`alert-mail: ${line}\n`));
  const arg = argv.find((a) => a.startsWith("--subject="));
  const subject = arg ? arg.slice("--subject=".length).trim() : "";
  const text = await readAll(input);
  if (!subject || !text.trim()) {
    tell('usage: alert-mail.js --subject="..." < text');
    return 2;
  }
  try {
    const r = await mailAlert({ subject, text }, deps);
    if (r.skipped) {
      tell(r.skipped);
      return 3;
    }
    tell(`mailed to ${r.mailed} recipient(s)`);
    return 0;
  } catch (err) {
    tell(`not mailed: ${String((err && (err.code || err.message)) || err).slice(0, 120)}`);
    return 1;
  }
}

if (require.main === module) {
  // Exits at once: a database pool or a Redis client the sender opened must not hold it open.
  main(process.argv.slice(2), process.stdin).then((code) => process.exit(code));
}

module.exports = { addresses, mails, mailAlert, main };
