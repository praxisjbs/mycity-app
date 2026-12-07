"use strict";
/**
 * The vault: every file the system keeps, uploaded or generated, is a `document`
 * row and a file under MEDIA_ROOT (BACKEND_STRUCTURE §5). A module never keeps its
 * own file table or a path column; it keeps a document_id.
 *
 *   // controller: upload.single("file", { purpose: "document" }) ran first
 *   const doc = await atomically(client, () =>
 *     vault.store(client, {
 *       file: readUpload(req),
 *       purpose: "document",
 *       doc_type: "employee_certificate",           // registered with defineDocumentType()
 *       entity: { type: "employee", id: employeeId },
 *       subject_employee_id: employeeId,           // whose document it is (ESS "self" access)
 *       sensitivity: "personal",                   // normal | personal | restricted
 *       actor: req.user,
 *     }));
 *
 * What store() does, in order:
 *   0. the doc type must be registered (shared/documents/types.js), or 422 UNKNOWN_DOC_TYPE;
 *   1. the type from the bytes (sniff), refused unless the purpose allows it (mime-policy);
 *   2. an image goes through the image pipeline (profile from the purpose), so the master
 *      is re-encoded, upright and stripped of GPS and other metadata;
 *   3. the master is stored under a generated key (<area>/<yyyy>/<mm>/<uuid>.<ext>) and
 *      hashed AS STORED; image variants go to derived/<document id>/;
 *   4. the row is written in the caller's transaction and document.stored is emitted, so
 *      the follow-on work (scan, voice/video transcoding, a PDF's first page) runs in the
 *      worker after commit; completeAv() and completePdf() record it and emit
 *      document.derived.
 *
 * A stranger's upload (`stranger: true`: a CV, a candidate's document) is not touched
 * beyond the type check: it lands in quarantine/ with scan_status "pending", and only
 * completeScan() after a clean clamd verdict processes it and moves it into the vault.
 * An image over the pipeline's pixel limit is refused at the door from its header, as a
 * staff upload is; one the pipeline refuses after the scan (too large, damaged) is
 * `refused` and stays in quarantine. Nothing serves a pending, infected or refused file.
 *
 * Versions, not overwrites: supersede() adds a new row pointing at the old one; the old
 * bytes stay. A locked document (signed, sent, filed) cannot be superseded.
 *
 * Who may read a document (canRead): the CEO; the employee it is about; whoever uploaded
 * it; otherwise a `view` grant on the module that owns the document (its doc type's
 * `module`, else the module of the record it belongs to, from the route map), within
 * scope (all, or the subject is in the caller's team, or is the caller). A `restricted`
 * document (payslip, bank letter, ID) also needs that module's `edit` grant, so view-only
 * roles cannot open them. A module whose records need a finer rule (a direct message's
 * attachment is for the two people in it) registers it with defineAccess(); that rule
 * then decides alone.
 *
 * Tables (migration 0080; BACKEND_STRUCTURE §11.1): document, document_variant.
 */
const crypto = require("node:crypto");
const { AppError } = require("../errors");
const { atomically, inTransaction } = require("../db/tx");
const { sniff, typeForExt } = require("../files/sniff");
const policy = require("../files/mime-policy");
const { variantKey } = require("../files/variant-key");
const docTypes = require("./types");
const { sha256 } = require("../files/hash");
const {
  displayName,
  storageKey,
  contentDisposition,
} = require("../files/safe-name");
const { emit } = require("../events/emit");
const { defineEvents } = require("../events/catalogue");
const routeMap = require("../route-map");
const grantsCache = require("../rbac/grants-cache");
const storage = require("../../services/storage/storage.service");
const images = require("../../services/media/image-pipeline");

const EVENTS = defineEvents("settings", {
  "document.stored": { summary: "A file was stored" },
  "document.superseded": { summary: "A file was replaced by a new version" },
  "document.locked": { summary: "A document was locked" },
  "document.scanned": { summary: "A file from outside was scanned" },
  "document.render_requested": {
    summary: "A document was queued for generation",
  },
  "document.generated": { summary: "A document was generated" },
  "document.render_failed": { summary: "A document could not be generated" },
  "document.removed": { summary: "A file was removed from the vault" },
  "document.claimed": { summary: "A staged file was bound to the record that holds it" },
  "document.derived": {
    summary: "A file's derived sizes were made: a PDF's first page, a video's poster",
  },
});

const SENSITIVITIES = new Set(["normal", "personal", "restricted"]);
const SOURCES = new Set(["upload", "generated", "import"]);
/** What the image pipeline refuses for good: the file's own state, which no retry changes. */
const PIPELINE_REFUSALS = new Set(["IMAGE_TOO_LARGE", "IMAGE_UNREADABLE"]);
const DOC_TYPE_RE = /^[a-z][a-z0-9_]{1,63}$/;

const COLUMNS = `document_id, doc_type, title, original_name, storage_key, mime, bytes, content_hash, version,
  supersedes_id, is_current, entity_type, entity_id, subject_employee_id, sensitivity, locked_at, expires_on,
  scan_status, source, number, template_key, template_version, render_status, render_error, width, height,
  duration_ms, page_count, uploaded_by, created_at`;

/** Where a purpose's files live (BACKEND_STRUCTURE §1). */
const AREA_FOR = Object.freeze({
  avatar: "avatars",
  photo: "vault",
  document: "vault",
  signature: "vault",
  brand: "vault",
  voice_note: "comms",
  video: "comms",
  attachment: "comms",
  import_sheet: "imports",
});

const PROFILE_FOR = Object.freeze({
  avatar: "avatar",
  photo: "photo",
  signature: "signature",
  brand: "brand",
});

/** entity_type → (client, user, doc) => Promise<boolean> */
const ACCESS = new Map();

function moduleFor(entityType) {
  return routeMap.moduleOf(entityType) || "settings";
}

function actorId(actor) {
  if (!actor) return null;
  return typeof actor === "string" ? actor : actor.user_id || null;
}

function checkMeta({ doc_type: docType, entity, sensitivity, source }) {
  if (!DOC_TYPE_RE.test(String(docType || "")))
    throw new Error(`vault: doc_type "${docType}" is snake_case`);
  if (
    !entity ||
    !/^[a-z][a-z0-9_]*$/.test(String(entity.type || "")) ||
    !entity.id
  )
    throw new Error("vault: entity { type, id } is required");
  if (!SENSITIVITIES.has(sensitivity))
    throw new Error(
      `vault: sensitivity is normal, personal or restricted (got "${sensitivity}")`,
    );
  if (!SOURCES.has(source))
    throw new Error(
      `vault: source is upload, generated or import (got "${source}")`,
    );
}

async function insertRow(client, row) {
  const cols = Object.keys(row);
  const { rows } = await client.query(
    `INSERT INTO document (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING ${COLUMNS}`,
    cols.map((c) => row[c]),
  );
  return rows[0];
}

async function insertVariants(client, documentId, variants) {
  for (const v of variants) {
    await client.query(
      `INSERT INTO document_variant (document_id, kind, storage_key, mime, bytes, width, height)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (document_id, kind) DO UPDATE
         SET storage_key = EXCLUDED.storage_key, mime = EXCLUDED.mime, bytes = EXCLUDED.bytes,
             width = EXCLUDED.width, height = EXCLUDED.height`,
      [
        documentId,
        v.kind,
        v.key,
        v.mime,
        v.bytes,
        v.width || null,
        v.height || null,
      ],
    );
  }
}

/** Store image variants beside a master; one that fails to store is skipped. */
async function putVariants(documentId, variants) {
  const stored = [];
  for (const v of variants) {
    const key = variantKey(documentId, v.kind, v.ext);
    try {
      await storage.put(key, v.buffer, { overwrite: true });
      stored.push({
        kind: v.kind,
        key,
        mime: v.mime,
        bytes: v.buffer.length,
        width: v.width,
        height: v.height,
      });
    } catch {
      /* a missing variant is a slower list, never a lost document */
    }
  }
  return stored;
}

/** Bytes in → { master buffer, type, variants, width, height }, through the image pipeline when it is one. */
async function prepare(buffer, type, purpose) {
  if (!images.isProcessable(type))
    return { buffer, type, variants: [], width: null, height: null };
  const out = await images.processImage(
    buffer,
    type,
    PROFILE_FOR[purpose] || "document",
  );
  return {
    buffer: out.master.buffer,
    type: out.master.type,
    variants: out.variants,
    width: out.master.width,
    height: out.master.height,
  };
}

/**
 * Store a file and record it.
 * @param {import("pg").PoolClient} client  inside atomically()
 * @param {object} opts
 * @param {{buffer: Buffer, originalname: string}} opts.file   readUpload(req), or bytes the system made
 * @param {string} opts.purpose      an upload purpose (shared/http/body-limits.js)
 * @param {string} opts.doc_type     a registered doc type ("employee_certificate", "cv")
 * @param {{type: string, id: string}} opts.entity  the record it belongs to
 * @param {string} [opts.subject_employee_id]  the employee it is about
 * @param {"normal"|"personal"|"restricted"} [opts.sensitivity]  default: the doc type's
 * @param {"upload"|"import"} [opts.source]
 * @param {boolean} [opts.stranger]  sent by someone outside (public surface): quarantine and scan
 * @param {boolean} [opts.keep_refused]  a stranger's image over the pixel limit is kept as `refused`
 *                                       instead of refused to the sender (a mail: nobody to tell)
 * @param {string} [opts.title]
 * @param {string} [opts.expires_on]  YYYY-MM-DD (an ID card, a certificate)
 * @param {object|string|null} opts.actor
 * @returns {Promise<object>} the document row
 */
async function store(client, opts) {
  if (!inTransaction(client))
    throw new Error("vault.store must run inside atomically()");
  const docType = docTypes.assertDocType(opts.doc_type);
  const {
    file,
    purpose,
    sensitivity = docType.sensitivity,
    source = "upload",
    stranger = false,
  } = opts;
  checkMeta({ ...opts, sensitivity, source });
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new AppError("FILE_REQUIRED", "Choose a file to upload", 422, {
      file: ["is empty"],
    });
  }
  const sniffed = policy.assertAllowed(
    purpose,
    sniff(file.buffer, file.originalname),
  );

  // A stranger's image too large to process is refused now, while the sender can still send another.
  let refusedAtDoor = false;
  if (stranger) {
    try {
      await images.assertWithinLimit(file.buffer, sniffed);
    } catch (err) {
      if (!opts.keep_refused || err.code !== "IMAGE_TOO_LARGE") throw err;
      refusedAtDoor = true;
    }
  }

  const id = crypto.randomUUID();
  const ready = stranger
    ? {
        buffer: file.buffer,
        type: sniffed,
        variants: [],
        width: null,
        height: null,
      }
    : await prepare(file.buffer, sniffed, purpose);
  const key = stranger
    ? storageKey("quarantine", ready.type.ext)
    : storageKey(AREA_FOR[purpose] || "vault", ready.type.ext);
  await storage.put(key, ready.buffer);
  const variants = await putVariants(id, ready.variants);

  const row = await insertRow(client, {
    document_id: id,
    doc_type: opts.doc_type,
    title: opts.title ? String(opts.title).trim().slice(0, 200) : null,
    original_name: displayName(file.originalname, ready.type.ext),
    storage_key: key,
    mime: ready.type.mime,
    bytes: ready.buffer.length,
    content_hash: sha256(ready.buffer),
    version: opts.version || 1,
    supersedes_id: opts.supersedes_id || null,
    entity_type: opts.entity.type,
    entity_id: String(opts.entity.id),
    subject_employee_id: opts.subject_employee_id || null,
    sensitivity,
    expires_on: opts.expires_on || null,
    scan_status: refusedAtDoor ? "refused" : stranger ? "pending" : "skipped",
    source,
    width: ready.width,
    height: ready.height,
    uploaded_by: actorId(opts.actor),
  });
  await insertVariants(client, id, variants);

  // A transient file is read by the request that stored it and then removed: nothing derived.
  const needs = [];
  if (refusedAtDoor) {
    /* never scanned, never served */
  } else if (stranger) needs.push("scan");
  else if (docType.transient) {
    /* nothing to derive */
  } else if (sniffed.kind === "audio" || sniffed.kind === "video")
    needs.push("av");
  else if (sniffed.mime === "application/pdf") needs.push("pdf");
  await emit(client, {
    key: EVENTS.DOCUMENT_STORED,
    entity: { type: "document", id },
    module: moduleFor(opts.entity.type),
    actor: opts.actor,
    after: row,
    payload: {
      document_id: id,
      doc_type: row.doc_type,
      kind: sniffed.kind,
      needs,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
    },
  });
  return row;
}

/**
 * Replace a document with a new version. The old row and bytes stay; the new row
 * points at it. Refused for a locked document.
 * @param {import("pg").PoolClient} client  inside atomically()
 * @param {{document_id: string, file: object, purpose: string, actor: object, title?: string}} opts
 */
async function supersede(
  client,
  { document_id: oldId, file, purpose, actor, title },
) {
  if (!inTransaction(client))
    throw new Error("vault.supersede must run inside atomically()");
  const { rows } = await client.query(
    `SELECT ${COLUMNS} FROM document WHERE document_id = $1 FOR UPDATE`,
    [oldId],
  );
  const old = rows[0];
  if (!old) throw new AppError("NOT_FOUND", "Document not found", 404);
  if (old.locked_at)
    throw new AppError(
      "DOCUMENT_LOCKED",
      "This document is locked and cannot be replaced",
      409,
    );
  if (!old.is_current)
    throw new AppError(
      "DOCUMENT_SUPERSEDED",
      "A newer version of this document already exists",
      409,
    );
  await client.query(
    "UPDATE document SET is_current = false WHERE document_id = $1",
    [oldId],
  );
  const next = await store(client, {
    file,
    purpose,
    doc_type: old.doc_type,
    title: title || old.title,
    entity: { type: old.entity_type, id: old.entity_id },
    subject_employee_id: old.subject_employee_id,
    sensitivity: old.sensitivity,
    source: old.source,
    expires_on: old.expires_on,
    version: old.version + 1,
    supersedes_id: oldId,
    actor,
  });
  await emit(client, {
    key: EVENTS.DOCUMENT_SUPERSEDED,
    entity: { type: "document", id: next.document_id },
    module: moduleFor(old.entity_type),
    actor,
    payload: {
      document_id: next.document_id,
      supersedes_id: oldId,
      version: next.version,
    },
  });
  return next;
}

/** Lock a document (signed, sent, filed). Idempotent: locking twice changes nothing. */
async function lock(client, documentId, actor) {
  if (!inTransaction(client))
    throw new Error("vault.lock must run inside atomically()");
  const { rows } = await client.query(
    `SELECT ${COLUMNS} FROM document WHERE document_id = $1 FOR UPDATE`,
    [documentId],
  );
  if (!rows[0]) throw new AppError("NOT_FOUND", "Document not found", 404);
  if (rows[0].locked_at) return rows[0];
  const { rows: up } = await client.query(
    `UPDATE document SET locked_at = now() WHERE document_id = $1 RETURNING ${COLUMNS}`,
    [documentId],
  );
  await emit(client, {
    key: EVENTS.DOCUMENT_LOCKED,
    entity: { type: "document", id: documentId },
    module: moduleFor(up[0].entity_type),
    actor,
    payload: { document_id: documentId },
  });
  return up[0];
}

/**
 * Name a document by what it is, once that is known after it was stored: a file a stranger sent on
 * a link, before they said which item of their list it is ("Valid ID", not "IMG_2041.jpg"). Lists
 * show the title before the file's own name. A locked document keeps its title.
 * @returns {Promise<boolean>} whether the title changed
 */
async function setTitle(client, documentId, title) {
  if (!inTransaction(client))
    throw new Error("vault.setTitle must run inside atomically()");
  const { rowCount } = await client.query(
    `UPDATE document SET title = $2 WHERE document_id = $1 AND locked_at IS NULL AND title IS DISTINCT FROM $2`,
    [documentId, String(title).trim().slice(0, 200)],
  );
  return rowCount > 0;
}

/**
 * Set what a person says about a file they keep in a library of their own (a Document Centre company
 * document, docs/guides/document-centre.md §6.5): its title and when it expires. Only what is given
 * changes; `expires_on: null` clears the expiry. A locked document keeps both.
 * @param {import("pg").PoolClient} client  inside atomically()
 * @param {string} documentId
 * @param {{title?: string, expires_on?: string|null}} details
 * @returns {Promise<boolean>} whether anything changed
 */
async function setDetails(client, documentId, details = {}) {
  if (!inTransaction(client))
    throw new Error("vault.setDetails must run inside atomically()");
  const hasTitle = details.title !== undefined;
  const hasExpiry = details.expires_on !== undefined;
  if (!hasTitle && !hasExpiry) return false;
  const { rowCount } = await client.query(
    `UPDATE document
        SET title = CASE WHEN $2::boolean THEN $3::text ELSE title END,
            expires_on = CASE WHEN $4::boolean THEN $5::date ELSE expires_on END
      WHERE document_id = $1 AND locked_at IS NULL
        AND (($2::boolean AND title IS DISTINCT FROM $3::text) OR ($4::boolean AND expires_on IS DISTINCT FROM $5::date))`,
    [documentId, hasTitle, hasTitle ? String(details.title).trim().slice(0, 200) : null, hasExpiry, hasExpiry ? details.expires_on : null],
  );
  return rowCount > 0;
}

/**
 * Make a file already stored the next version of another: a stranger's replacement for a file of
 * theirs that was refused (a hire's second passport photograph after the first was rejected on the
 * onboarding case). The older one stays, in the newer one's versions, and leaves the lists that show
 * current documents only, so a person's record shows one entry for one requirement. Both must be on
 * the same record. Nothing changes when they are the same file, or the older one is no longer
 * current (already replaced). Refused for a locked document, as supersede() is, except with `sealed`:
 * the sealed copy of a signed document (its signatures, certificate and QR) taking the place of the
 * copy it was made from, which stays locked and unchanged, only no longer current.
 * @returns {Promise<boolean>} whether the older file was replaced now
 */
async function follow(client, { document_id: newId, supersedes_id: oldId, actor = null, sealed = false }) {
  if (!inTransaction(client))
    throw new Error("vault.follow must run inside atomically()");
  if (!oldId || !newId || oldId === newId) return false;
  const { rows } = await client.query(
    `SELECT ${COLUMNS} FROM document WHERE document_id = ANY($1::uuid[]) ORDER BY document_id FOR UPDATE`,
    [[oldId, newId]],
  );
  const old = rows.find((r) => r.document_id === oldId);
  const next = rows.find((r) => r.document_id === newId);
  if (!next) throw new AppError("NOT_FOUND", "Document not found", 404);
  if (!old || !old.is_current) return false;
  if (old.entity_type !== next.entity_type || old.entity_id !== next.entity_id)
    throw new Error("vault.follow: both files must be on the same record");
  if (next.supersedes_id || !next.is_current)
    throw new Error("vault.follow: the newer file already follows another");
  if (old.locked_at && !sealed)
    throw new AppError("DOCUMENT_LOCKED", "This document is locked and cannot be replaced", 409);
  await client.query("UPDATE document SET is_current = false WHERE document_id = $1", [oldId]);
  await client.query(
    "UPDATE document SET supersedes_id = $2, version = $3 WHERE document_id = $1",
    [newId, oldId, old.version + 1],
  );
  await emit(client, {
    key: EVENTS.DOCUMENT_SUPERSEDED,
    entity: { type: "document", id: newId },
    module: moduleFor(old.entity_type),
    actor,
    payload: { document_id: newId, supersedes_id: oldId, version: old.version + 1 },
  });
  return true;
}

/**
 * Remove a document that was only ever meant to be kept for a while (an export, a day after
 * it was made: shared/documents/exports.js). The row and its derived files' rows go now, inside
 * the caller's transaction, with `document.removed` on the record; the bytes go after commit,
 * when the caller passes what this returns to removeFiles(), so a rolled-back removal
 * never leaves a row pointing at nothing. A locked document (signed, sent, filed) is never
 * removed, unless it is an export, which a render locked before exports were kept a day.
 * Gone already is not an error: answers null.
 * @returns {Promise<string[]|null>} the storage keys to remove after commit
 */
async function remove(client, documentId, { actor = null, reason } = {}) {
  if (!inTransaction(client))
    throw new Error("vault.remove must run inside atomically()");
  const { rows } = await client.query(
    `SELECT ${COLUMNS} FROM document WHERE document_id = $1 FOR UPDATE`,
    [documentId],
  );
  const doc = rows[0];
  if (!doc) return null;
  if (doc.locked_at && !docTypes.isExport(doc.doc_type))
    throw new AppError("DOCUMENT_LOCKED", "A locked document is kept", 409);
  const { rows: variants } = await client.query(
    "SELECT storage_key FROM document_variant WHERE document_id = $1",
    [documentId],
  );
  await client.query("DELETE FROM document WHERE document_id = $1", [documentId]);
  await emit(client, {
    key: EVENTS.DOCUMENT_REMOVED,
    entity: { type: "document", id: documentId },
    module: moduleFor(doc.entity_type),
    actor,
    before: doc,
    payload: { document_id: documentId, doc_type: doc.doc_type },
    metadata: reason ? { reason } : undefined,
  });
  return [doc.storage_key, ...variants.map((v) => v.storage_key)];
}

/** After commit: delete the bytes remove() gave back. A file already gone is not an error. */
async function removeFiles(keys) {
  for (const key of keys || []) await storage.remove(key);
}

/** How long a transient file (types.js) may outlive the request that stored it. */
const TRANSIENT_MINUTES = 60;

/**
 * The export-cleanup job's second sweep: a transient file its request did not remove (the
 * process stopped mid-request, a tab closed between upload and transcript) leaves the vault once
 * it is TRANSIENT_MINUTES old, its row with `document.removed` on the record, then its bytes.
 * @param {Date} [now]
 * @returns {Promise<{removed: number}>}
 */
async function purgeTransient(now = new Date(), { db = require("../../config/db").pool } = {}) {
  const types = docTypes.transientTypes();
  if (types.length === 0) return { removed: 0 };
  const { rows } = await db.query(
    `SELECT document_id FROM document
      WHERE doc_type = ANY($1::text[]) AND created_at < $2::timestamptz - make_interval(mins => $3::int)
      ORDER BY created_at, document_id`,
    [types, now.toISOString(), TRANSIENT_MINUTES],
  );
  let removed = 0;
  for (const { document_id: id } of rows) {
    const client = await db.connect();
    let keys;
    try {
      keys = await atomically(client, () => remove(client, id, { reason: `transient, left ${TRANSIENT_MINUTES} minutes` }));
    } finally {
      client.release();
    }
    if (!keys) continue;
    await removeFiles(keys);
    removed += 1;
  }
  return { removed };
}

/**
 * Give a stranger's upload to the record it was sent for. A file sent on a public form before
 * the record exists (a CV on the Apply form) is stored against the link it came on; the
 * service that creates the record moves it there in the same transaction. Only a file still
 * held by `from` moves, so an upload sent on another link is refused (null).
 * @param {import("pg").PoolClient} client  inside atomically()
 * @param {string} documentId
 * @param {{from: {type: string, id: string}, to: {type: string, id: string}, doc_type: string}} move
 * @returns {Promise<object|null>} the document row, or null when it is not held by `from`
 */
async function adopt(client, documentId, { from, to, doc_type: docType }) {
  if (!inTransaction(client))
    throw new Error("vault.adopt must run inside atomically()");
  const { rows } = await client.query(
    `UPDATE document SET entity_type = $4, entity_id = $5
      WHERE document_id = $1 AND entity_type = $2 AND entity_id = $3 AND doc_type = $6
        AND scan_status NOT IN ('infected', 'refused')
      RETURNING ${COLUMNS}`,
    [documentId, from.type, String(from.id), to.type, String(to.id), docType],
  );
  return rows[0] || null;
}

/** The doc type the upload engine stages a file under (modules/documents, POST /documents). */
const STAGED_DOC_TYPE = "staged_upload";

/**
 * Bind a file staged through POST /documents to the record that now holds it (an expense's
 * invoice, a disbursement's receipt): its doc type, record and subject become the record's, so
 * the record's own read rule decides who opens it from then on. Only the person who staged it
 * claims it, once. A file this record already holds is answered as it is, so a draft saved again
 * names its invoice again without a second claim.
 * @param {import("pg").PoolClient} client  inside atomically()
 * @param {{document_id: string, doc_type: string, entity: {type: string, id: string},
 *          subject_employee_id?: string|null, actor: object, field?: string,
 *          sensitivity?: "normal"|"personal"|"restricted"}} opts
 *   field        the request's field the id came in on, for the refusal
 *   sensitivity  the file's sensitivity from now on, when the record's own is stricter than a staged file's (a
 *                statutory source is restricted); left as staged otherwise
 * @returns {Promise<object>} the document row
 */
async function claim(client, { document_id: id, doc_type: docType, entity, subject_employee_id: subjectId = null, actor, field = "document_id", sensitivity = null }) {
  if (!inTransaction(client)) throw new Error("vault.claim must run inside atomically()");
  docTypes.assertDocType(docType);
  const { rows } = await client.query(`SELECT ${COLUMNS} FROM document WHERE document_id = $1 FOR UPDATE`, [id]);
  const doc = rows[0] || null;
  if (doc && doc.doc_type === docType && doc.entity_type === entity.type && doc.entity_id === String(entity.id)) return doc;
  if (!doc || doc.doc_type !== STAGED_DOC_TYPE || !doc.is_current || !doc.uploaded_by || doc.uploaded_by !== actorId(actor))
    throw new AppError("DOCUMENT_NOT_STAGED", "Upload the file again", 422, { [field]: ["Upload it again"] });
  if (sensitivity !== null && !SENSITIVITIES.has(sensitivity)) throw new Error(`vault.claim: unknown sensitivity ${sensitivity}`);
  const { rows: after } = await client.query(
    `UPDATE document SET doc_type = $2, entity_type = $3, entity_id = $4, subject_employee_id = $5,
            sensitivity = COALESCE($6, sensitivity)
      WHERE document_id = $1
      RETURNING ${COLUMNS}`,
    [id, docType, entity.type, String(entity.id), subjectId, sensitivity],
  );
  await emit(client, {
    key: EVENTS.DOCUMENT_CLAIMED,
    entity: { type: "document", id },
    module: moduleFor(entity.type),
    actor,
    before: { doc_type: doc.doc_type, entity_type: doc.entity_type, entity_id: doc.entity_id },
    after: { doc_type: docType, entity_type: entity.type, entity_id: String(entity.id) },
    payload: { document_id: id, doc_type: docType, entity_type: entity.type, entity_id: String(entity.id) },
  });
  return after[0];
}

async function get(client, documentId) {
  const { rows } = await client.query(
    `SELECT ${COLUMNS} FROM document WHERE document_id = $1`,
    [documentId],
  );
  return rows[0] || null;
}

async function variantOf(client, documentId, kind) {
  const { rows } = await client.query(
    "SELECT kind, storage_key, mime, bytes, width, height FROM document_variant WHERE document_id = $1 AND kind = $2",
    [documentId, kind],
  );
  return rows[0] || null;
}

/* ------------------------------------------------------------------ *
 * Access
 * ------------------------------------------------------------------ */

/**
 * A finer read rule for one entity type's documents. The rule decides alone.
 * @param {string} entityType
 * @param {(client, user, doc) => Promise<boolean>} fn
 */
function defineAccess(entityType, fn) {
  if (ACCESS.has(entityType) && ACCESS.get(entityType) !== fn)
    throw new Error(`vault.defineAccess: ${entityType} already has a rule`);
  ACCESS.set(entityType, fn);
}

/** Whether an entity type's documents have a read rule of their own (the library's sources check theirs against it). */
const hasAccess = (entityType) => ACCESS.has(entityType);

async function canRead(client, user, doc) {
  if (!user || !user.user_id || !doc) return false;
  const rule = ACCESS.get(doc.entity_type);
  if (rule) return Boolean(await rule(client, user, doc));
  if (user.is_ceo === true) return true;
  if (doc.subject_employee_id && doc.subject_employee_id === user.employee_id)
    return true;
  if (doc.uploaded_by && doc.uploaded_by === user.user_id) return true;

  const owner = docTypes.typeOf(doc.doc_type);
  const module = (owner && owner.module) || routeMap.moduleOf(doc.entity_type);
  if (!module) return false;
  const { scopeFromGrants } = require("../../middleware/rbac");
  const rows = await grantsCache.getGrants(client, {
    role_ids: user.role_ids || [],
    module,
  });
  const scope = scopeFromGrants(rows, "view");
  if (!scope) return false;
  if (doc.sensitivity === "restricted" && !scopeFromGrants(rows, "edit"))
    return false;
  if (scope === "all") return true;
  if (!doc.subject_employee_id) return false;
  if (scope === "own") return doc.subject_employee_id === user.employee_id;
  const team = await grantsCache.getTeamEmployeeIds(client, user.employee_id);
  return team.includes(doc.subject_employee_id);
}

/** The document, or a 404 when it does not exist OR the caller may not read it. */
async function getReadable(client, user, documentId) {
  const doc = await get(client, documentId);
  if (!doc || !(await canRead(client, user, doc)))
    throw new AppError("NOT_FOUND", "Document not found", 404);
  return doc;
}

/* ------------------------------------------------------------------ *
 * Serving
 * ------------------------------------------------------------------ */

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || "").trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start;
  let end;
  if (m[1] === "") {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start > end || start >= size) return "unsatisfiable";
  return { start, end };
}

/**
 * Send a document's bytes (or one variant's). The caller has already checked access
 * (getReadable). Single byte ranges are honoured, so audio and video seek.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {object} doc
 * @param {{variant?: object|null, inline?: boolean}} [opts]
 */
async function serve(req, res, doc, { variant = null, inline = false } = {}) {
  if (doc.scan_status === "pending")
    throw new AppError(
      "DOCUMENT_SCANNING",
      "This file is still being checked. Try again in a minute.",
      409,
    );
  if (doc.scan_status === "infected")
    throw new AppError(
      "DOCUMENT_INFECTED",
      "This file failed its virus check and cannot be opened.",
      410,
    );
  if (doc.scan_status === "refused")
    throw new AppError(
      "DOCUMENT_REFUSED",
      "This image could not be processed. Ask for another copy.",
      410,
    );
  if (doc.render_status === "pending")
    throw new AppError(
      "DOCUMENT_RENDERING",
      "This document is still being generated.",
      409,
    );
  if (doc.render_status === "failed")
    throw new AppError(
      "DOCUMENT_RENDER_FAILED",
      "This document could not be generated.",
      410,
    );

  const key = variant ? variant.storage_key : doc.storage_key;
  // Served as its stored type only if that type is on an allow-list; anything else is
  // inert application/octet-stream and always a download (mime-policy.servedType).
  const mime = policy.servedType(variant ? variant.mime : doc.mime);
  const inlineOk =
    mime !== policy.FALLBACK_TYPE && (inline || Boolean(variant));
  const meta = await storage.stat(key);
  if (!meta)
    throw new AppError(
      "FILE_MISSING",
      "The file for this document is missing",
      410,
    );

  const range = req.headers.range
    ? parseRange(req.headers.range, meta.bytes)
    : null;
  if (range === "unsatisfiable") {
    res.status(416).set("Content-Range", `bytes */${meta.bytes}`).end();
    return;
  }
  res.set({
    "Content-Type": mime,
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Cache-Control": variant ? "private, max-age=300" : "private, no-store",
    "Content-Disposition": contentDisposition(doc.original_name, {
      inline: inlineOk,
    }),
  });
  if (mime !== "application/pdf")
    res.set(
      "Content-Security-Policy",
      "sandbox; default-src 'none'; img-src 'self'; media-src 'self'",
    );
  if (doc.content_hash && !variant) res.set("ETag", `"${doc.content_hash}"`);

  const { stream } = await storage.open(key, range || {});
  if (range) {
    res.status(206).set({
      "Content-Range": `bytes ${range.start}-${range.end}/${meta.bytes}`,
      "Content-Length": String(range.end - range.start + 1),
    });
  } else {
    res.status(200).set("Content-Length", String(meta.bytes));
  }
  await new Promise((resolve, reject) => {
    stream.on("error", reject);
    res.on("close", () => {
      stream.destroy();
      resolve();
    });
    stream.pipe(res);
  });
}

/* ------------------------------------------------------------------ *
 * Worker follow-ups
 * ------------------------------------------------------------------ */

/**
 * Record a clamd verdict for a quarantined upload. Clean: processed like any upload and
 * moved into the vault. Infected: left in quarantine, marked, never served.
 * @param {import("pg").PoolClient} client  inside atomically()
 * @param {string} documentId
 * @param {{clean: boolean, signature?: string}} verdict
 */
async function completeScan(client, documentId, verdict) {
  if (!inTransaction(client))
    throw new Error("vault.completeScan must run inside atomically()");
  const { rows } = await client.query(
    `SELECT ${COLUMNS} FROM document WHERE document_id = $1 FOR UPDATE`,
    [documentId],
  );
  const doc = rows[0];
  if (!doc || doc.scan_status !== "pending") return doc || null;

  if (!verdict.clean) {
    const { rows: up } = await client.query(
      `UPDATE document SET scan_status = 'infected' WHERE document_id = $1 RETURNING ${COLUMNS}`,
      [documentId],
    );
    await emit(client, {
      key: EVENTS.DOCUMENT_SCANNED,
      entity: { type: "document", id: documentId },
      module: moduleFor(doc.entity_type),
      actor: null,
      payload: {
        document_id: documentId,
        clean: false,
        signature: verdict.signature || null,
      },
    });
    return up[0];
  }

  const bytes = await storage.get(doc.storage_key);
  const type = typeForExt(doc.storage_key.split(".").pop());
  let ready;
  try {
    ready = await prepare(bytes, type, "document");
  } catch (err) {
    // Too large or damaged is the file's own state, and a retry cannot change it: record it and stop.
    if (!PIPELINE_REFUSALS.has(err.code)) throw err;
    const { rows: up } = await client.query(
      `UPDATE document SET scan_status = 'refused' WHERE document_id = $1 RETURNING ${COLUMNS}`,
      [documentId],
    );
    await emit(client, {
      key: EVENTS.DOCUMENT_SCANNED,
      entity: { type: "document", id: documentId },
      module: moduleFor(doc.entity_type),
      actor: null,
      payload: { document_id: documentId, clean: true, refused: err.code },
    });
    return up[0];
  }
  const key = storageKey("vault", ready.type.ext);
  await storage.put(key, ready.buffer);
  const variants = await putVariants(documentId, ready.variants);
  const { rows: up } = await client.query(
    `UPDATE document SET scan_status = 'clean', storage_key = $2, mime = $3, bytes = $4, content_hash = $5,
            width = $6, height = $7
      WHERE document_id = $1 RETURNING ${COLUMNS}`,
    [
      documentId,
      key,
      ready.type.mime,
      ready.buffer.length,
      sha256(ready.buffer),
      ready.width,
      ready.height,
    ],
  );
  await insertVariants(client, documentId, variants);
  await emit(client, {
    key: EVENTS.DOCUMENT_SCANNED,
    entity: { type: "document", id: documentId },
    module: moduleFor(doc.entity_type),
    actor: null,
    payload: {
      document_id: documentId,
      clean: true,
      quarantine_key: doc.storage_key,
    },
  });
  return up[0];
}

/** Tell the follow-on work a document's derived files are ready. */
async function derivedEvent(client, documentId, variants) {
  const doc = await get(client, documentId);
  if (!doc) return;
  await emit(client, {
    key: EVENTS.DOCUMENT_DERIVED,
    entity: { type: "document", id: documentId },
    module: moduleFor(doc.entity_type),
    actor: null,
    payload: {
      document_id: documentId,
      entity_type: doc.entity_type,
      entity_id: doc.entity_id,
      variants: variants.map((v) => v.kind),
    },
  });
}

/** Record transcoded audio/video variants and the duration (av-transcode job). */
async function completeAv(client, documentId, derived) {
  if (!inTransaction(client))
    throw new Error("vault.completeAv must run inside atomically()");
  await insertVariants(client, documentId, derived.variants);
  await client.query(
    `UPDATE document SET duration_ms = COALESCE($2, duration_ms), width = COALESCE($3, width), height = COALESCE($4, height),
            waveform = COALESCE($5::smallint[], waveform)
      WHERE document_id = $1`,
    [documentId, derived.duration_ms, derived.width, derived.height, derived.waveform ?? null],
  );
  await derivedEvent(client, documentId, derived.variants);
}

/**
 * Record a PDF's first page as pictures and its page count (media-derive job,
 * services/media/pdf-pipeline.js). width and height are the first page's, in points,
 * so a screen draws the picture at the page's shape before it arrives.
 */
async function completePdf(client, documentId, derived) {
  if (!inTransaction(client))
    throw new Error("vault.completePdf must run inside atomically()");
  await insertVariants(client, documentId, derived.variants);
  await client.query(
    "UPDATE document SET page_count = $2, width = COALESCE($3, width), height = COALESCE($4, height) WHERE document_id = $1",
    [documentId, derived.page_count, derived.width, derived.height],
  );
  await derivedEvent(client, documentId, derived.variants);
}

module.exports = {
  EVENTS,
  COLUMNS,
  AREA_FOR,
  store,
  supersede,
  claim,
  STAGED_DOC_TYPE,
  lock,
  setTitle,
  setDetails,
  follow,
  remove,
  removeFiles,
  TRANSIENT_MINUTES,
  purgeTransient,
  adopt,
  get,
  getReadable,
  variantOf,
  canRead,
  defineAccess,
  hasAccess,
  serve,
  parseRange,
  completeScan,
  completeAv,
  completePdf,
  insertRow,
  moduleFor,
};
