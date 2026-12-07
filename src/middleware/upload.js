"use strict";
/**
 * Receive a file. Multipart only, held in memory, never written to disk here.
 *
 *   route(router, "post", "/:id/documents", contract,
 *     requirePermission("people", "edit"),
 *     upload.single("file", { purpose: "document" }),
 *     controller.addDocument);
 *
 *   // controller
 *   const file = readUpload(req);   // { buffer, originalname, size, purpose }
 *
 * What happens next is the vault's job (shared/documents/vault.js): the type is
 * read from the bytes (shared/files/sniff.js), checked against the purpose's
 * allow-list, named by uuid, run through the image or audio/video pipeline,
 * hashed as stored, and recorded. This file only gets the bytes in safely:
 *
 *  - multer reads no more than the purpose's own cap (never above the 50 MB hard cap), so a file
 *    over it is refused as it arrives, not after it sits in memory; one file per field;
 *  - a route may narrow that cap for who sends to it (`cap`): a stranger's file stays within what
 *    the virus scanner reads, a mail attachment within what a mail server takes;
 *  - the browser's Content-Type and file name are kept for display only and are
 *    never trusted for the type;
 *  - multer errors become readable AppErrors (413 with the limit in words);
 *  - there is no base64-in-JSON path; files are multipart only.
 */
const multer = require("multer");
const { AppError } = require("../shared/errors");
const {
  UPLOAD_HARD_CAP,
  UPLOAD_CAPS,
  describeBytes,
} = require("../shared/http/body-limits");

const readers = new Map();

/** The multer that stops reading at `limit` bytes; one per limit, made the first time it is asked for. */
function memoryFor(limit) {
  if (!readers.has(limit)) {
    readers.set(
      limit,
      multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: limit, files: 10, fields: 30, parts: 40 },
      }),
    );
  }
  return readers.get(limit);
}

function tooLarge(limit) {
  return new AppError(
    "FILE_TOO_LARGE",
    `That file is larger than ${describeBytes(limit)}. Choose a smaller file.`,
    413,
  );
}

function translate(err, limit) {
  if (!err) return null;
  if (err.code === "LIMIT_FILE_SIZE") return tooLarge(limit);
  if (err.code === "LIMIT_UNEXPECTED_FILE" || err.code === "LIMIT_FILE_COUNT") {
    return new AppError(
      "UNEXPECTED_FILE",
      "This upload has a file where none was expected",
      400,
    );
  }
  if (err.code && String(err.code).startsWith("LIMIT_")) {
    return new AppError("UPLOAD_REJECTED", "This upload is malformed", 400);
  }
  return err;
}

/**
 * The most a route takes: its purpose's cap, or the narrower `cap` the route names. A route can
 * only narrow a purpose, never widen it, and nothing passes the hard cap.
 */
function capFor(purpose, narrower) {
  const cap = UPLOAD_CAPS[purpose];
  if (!cap)
    throw new Error(
      `upload: unknown purpose "${purpose}" (shared/http/body-limits.js UPLOAD_CAPS)`,
    );
  if (cap > UPLOAD_HARD_CAP)
    throw new Error(
      `upload: purpose "${purpose}" is above the hard cap (shared/http/body-limits.js)`,
    );
  if (narrower === undefined) return cap;
  if (!(narrower > 0 && narrower <= cap))
    throw new Error(
      `upload: a route's cap for "${purpose}" must be above 0 and at most ${describeBytes(cap)}`,
    );
  return narrower;
}

function checkSizes(files, cap) {
  for (const f of files) if (f.size > cap) throw tooLarge(cap);
}

/**
 * One file from `field`.
 * @param {string} field
 * @param {{purpose: string, required?: boolean, cap?: number}} opts  `cap`: fewer bytes than the purpose takes
 */
function single(field, { purpose, required = true, cap: narrower }) {
  const cap = capFor(purpose, narrower);
  const handler = memoryFor(cap).single(field);
  return function uploadSingle(req, res, next) {
    handler(req, res, (err) => {
      const e = translate(err, cap);
      if (e) return next(e);
      try {
        if (!req.file && required)
          throw new AppError("FILE_REQUIRED", "Choose a file to upload", 422, {
            [field]: ["is required"],
          });
        if (req.file) checkSizes([req.file], cap);
        req.upload_purpose = purpose;
        return next();
      } catch (checkErr) {
        return next(checkErr);
      }
    });
  };
}

/**
 * Up to `max` files from `field` (a chat message with several attachments).
 * @param {string} field
 * @param {{purpose: string, max?: number, cap?: number}} opts  `cap`: fewer bytes than the purpose takes
 */
function array(field, { purpose, max = 5, cap: narrower }) {
  const cap = capFor(purpose, narrower);
  const handler = memoryFor(cap).array(field, max);
  return function uploadArray(req, res, next) {
    handler(req, res, (err) => {
      const e = translate(err, cap);
      if (e) return next(e);
      try {
        checkSizes(req.files || [], cap);
        req.upload_purpose = purpose;
        return next();
      } catch (checkErr) {
        return next(checkErr);
      }
    });
  };
}

const toUpload = (f, purpose) => ({
  buffer: f.buffer,
  size: f.size,
  originalname: f.originalname || "upload",
  declared_type: f.mimetype || null,
  purpose,
});

/**
 * The file a single() upload received, or null.
 * @returns {{buffer: Buffer, size: number, originalname: string, declared_type: string|null, purpose: string}|null}
 */
function readUpload(req) {
  return req.file && Buffer.isBuffer(req.file.buffer)
    ? toUpload(req.file, req.upload_purpose)
    : null;
}

/** The files an array() upload received. */
function readUploads(req) {
  return (req.files || [])
    .filter((f) => Buffer.isBuffer(f.buffer))
    .map((f) => toUpload(f, req.upload_purpose));
}

module.exports = { single, array, readUpload, readUploads };
