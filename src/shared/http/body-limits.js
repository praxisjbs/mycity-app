"use strict";
/**
 * Every size limit a request meets, in one place, in the order it meets them
 * (BACKEND_STRUCTURE §5.2). The "works locally, fails live with a 413" bug is
 * always two of these disagreeing; written together, they cannot drift.
 *
 *   1. proxy        client_max_body_size 60m        ops/nginx/mycity.conf, docs/runbooks/proxy.md
 *   2. JSON body    JSON_LIMIT (1 MB)               express.json() in app.js
 *   3. multipart    UPLOAD_HARD_CAP (50 MB)         multer in middleware/upload.js
 *   4. per purpose  UPLOAD_CAPS[purpose]            multer stops reading at it (middleware/upload.js)
 *   5. per route    a `cap` on the route            where a purpose's cap is too wide for who sends
 *
 * The proxy cap sits above the hard cap so an oversized file is refused by Node
 * with a readable message, not by the proxy with an HTML 413 page.
 *
 * Files only ever arrive as multipart. There is no base64-in-JSON path, which is
 * why the JSON limit can stay small and needs no per-route exceptions.
 */
const MB = 1024 * 1024;

/**
 * Documented here; set in ops/nginx/mycity.conf, which only the provisioning script installs
 * (a release does not). Must stay above UPLOAD_HARD_CAP, with room for the multipart framing.
 */
const PROXY_BODY_CAP = "60m";

const JSON_LIMIT = "1mb";

const UPLOAD_HARD_CAP = 50 * MB;

/**
 * The largest file clamd reads (its StreamMaxLength, 25 MB as installed). A file a stranger sends is
 * scanned before anyone opens it, and one over this is never given a verdict, so it would wait in
 * quarantine for good. Every route a stranger reaches stays at or under it (body-limits.test.js).
 */
const SCANNED_UPLOAD_CAP = 25 * MB;

/** A new hire's file on the Upload Documents page, a stranger's, as it was before staff files grew. */
const ONBOARDING_FILE_CAP = 15 * MB;

/** A message's attachment: mail servers refuse a message over about 25 MB, so the composer stops there. */
const MAIL_ATTACHMENT_CAP = 25 * MB;

/**
 * Per purpose. A purpose names what the file is for; shared/files/mime-policy.js
 * keys its allow-list by the same names.
 */
const UPLOAD_CAPS = Object.freeze({
  avatar: 5 * MB,
  photo: 10 * MB,
  // A staff file: a company document, an employee's record, a receipt, a signed copy.
  document: 50 * MB,
  voice_note: 10 * MB,
  video: 25 * MB,
  // A proposal, an agreement, a deck, a recording: what staff attach to a record or a chat.
  attachment: 50 * MB,
  import_sheet: 10 * MB,
  signature: 2 * MB,
  brand: 5 * MB,
  // A check-in's evidence: a report, a screenshot, a sheet (docs/guides/performance.md §6.14).
  performance_evidence: 15 * MB,
  // A CV on the Apply form (docs/guides/recruitment.md §6.2).
  cv: 10 * MB,
  // A file answer to an assessment, at the scanner's limit (docs/guides/recruitment.md §6.7).
  assessment_answer: SCANNED_UPLOAD_CAP,
  assessment_import: 1 * MB,
  // A document attached to a question on Praxis AI, at the AI client's FILE_MAX_BYTES (docs/guides/praxis-ai.md §6.18).
  ai_attachment: 10 * MB,
});

/** "15 MB", for messages people read. */
function describeBytes(bytes) {
  return bytes >= MB
    ? `${Math.round(bytes / MB)} MB`
    : `${Math.ceil(bytes / 1024)} KB`;
}

module.exports = {
  PROXY_BODY_CAP,
  JSON_LIMIT,
  UPLOAD_HARD_CAP,
  SCANNED_UPLOAD_CAP,
  ONBOARDING_FILE_CAP,
  MAIL_ATTACHMENT_CAP,
  UPLOAD_CAPS,
  describeBytes,
  MB,
};
