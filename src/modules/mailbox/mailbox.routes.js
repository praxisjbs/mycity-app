"use strict";
/**
 * Mailbox routes (docs/guides/mailbox.md §5), under /api/v1/mailbox. Every route is the
 * caller's own mailbox: the service starts from their account, so there is no id of
 * another person's mail to try.
 */
const express = require("express");
const c = require("@mycity/contract");
const { route } = require("../../http/route");
const { requirePermission, requireCapability } = require("../../middleware/rbac");
const upload = require("../../middleware/upload");
const { MAIL_ATTACHMENT_CAP } = require("../../shared/http/body-limits");
const controller = require("./mailbox.controller");

const router = express.Router();
const mb = c.mailbox;
const view = () => requirePermission("mailbox", "view");
const create = () => requirePermission("mailbox", "create");
/** Configure Signature: the company's links and switches (mailbox.md §8). */
const configure = () => requireCapability("mailbox.signature");

route(
  router,
  "get",
  "/connection",
  { response: mb.MailConnection, summary: "My mailbox connection" },
  view(),
  controller.connection,
);
route(
  router,
  "post",
  "/connection",
  {
    body: mb.MailConnect,
    response: mb.MailConnection,
    summary: "Connect my mailbox with its address and password",
  },
  create(),
  controller.connect,
);
route(
  router,
  "post",
  "/connection/sync",
  {
    body: c.common.EmptyBody,
    response: mb.MailConnection,
    summary: "Fetch new mail now",
  },
  view(),
  controller.sync,
);
route(
  router,
  "post",
  "/connection/disconnect",
  {
    body: c.common.EmptyBody,
    response: mb.MailConnection,
    summary: "Disconnect my mailbox",
  },
  view(),
  controller.disconnect,
);
route(
  router,
  "get",
  "/threads",
  {
    query: mb.ThreadListQuery,
    response: mb.ThreadPage,
    summary: "A folder of my mail",
  },
  view(),
  controller.threads,
);
route(
  router,
  "get",
  "/threads/:id",
  { response: mb.Thread, summary: "One conversation" },
  view(),
  controller.thread,
);
route(
  router,
  "post",
  "/threads/:id/read",
  {
    body: c.common.EmptyBody,
    no_content: true,
    summary: "Mark a conversation read",
  },
  view(),
  controller.read,
);
route(
  router,
  "post",
  "/threads/:id/move",
  {
    body: mb.ThreadMove,
    no_content: true,
    summary: "Move a conversation to another folder",
  },
  view(),
  controller.move,
);
route(
  router,
  "post",
  "/image-trust",
  {
    body: mb.MailImageTrust,
    no_content: true,
    summary: "Always show, or stop showing, a sender's images",
  },
  view(),
  controller.imageTrust,
);
route(
  router,
  "post",
  "/folders/:kind/empty",
  {
    params: mb.FolderParams,
    body: c.common.EmptyBody,
    response: mb.EmptyResult,
    summary: "Empty Spam or Trash",
  },
  requirePermission("mailbox", "delete"),
  controller.empty,
);
route(
  router,
  "get",
  "/drafts/:id",
  { response: mb.MailDraft, summary: "One of my drafts" },
  view(),
  controller.draft,
);
route(
  router,
  "put",
  "/drafts/:id",
  {
    body: mb.MailDraftSave,
    response: mb.MailDraft,
    summary: "Save a draft as it is typed",
  },
  create(),
  controller.saveDraft,
);
route(
  router,
  "delete",
  "/drafts/:id",
  { no_content: true, summary: "Discard a draft" },
  create(),
  controller.deleteDraft,
);
route(
  router,
  "post",
  "/attachments",
  {
    body: c.documents.DocumentUpload,
    response: c.documents.DocumentRef,
    summary: "Attach a file to a message being written",
  },
  create(),
  upload.single("file", { purpose: "attachment", cap: MAIL_ATTACHMENT_CAP }),
  controller.attach,
);
route(
  router,
  "post",
  "/messages",
  {
    body: mb.MailSend,
    response: mb.QueuedMail,
    summary: "Send a message, now or at a time",
  },
  create(),
  controller.send,
);
route(
  router,
  "post",
  "/queue/:id/cancel",
  {
    body: c.common.EmptyBody,
    response: mb.QueuedMail,
    summary: "Cancel a scheduled message",
  },
  create(),
  controller.cancel,
);

/* Write With AI, Dictate and Summarise Thread (mailbox.md §3 steps 12 to 14): the owner's own mail. */
route(
  router,
  "post",
  "/assist",
  {
    body: mb.MailAssistRequest,
    response: mb.MailAssist,
    summary: "Draft or tidy the message being written with AI",
  },
  create(),
  controller.assist,
);
route(
  router,
  "post",
  "/dictation",
  {
    body: c.documents.DocumentUpload,
    response: c.documents.DocumentRef,
    summary: "A recording to write down, held until it is transcribed",
  },
  create(),
  upload.single("file", { purpose: "voice_note" }),
  controller.storeDictation,
);
route(
  router,
  "post",
  "/dictation/:id/transcript",
  {
    body: c.common.EmptyBody,
    response: mb.MailDictation,
    summary: "Write down a recording, then remove it",
  },
  create(),
  controller.transcript,
);
route(
  router,
  "post",
  "/threads/:id/summary",
  {
    body: c.common.EmptyBody,
    response: mb.ThreadSummary,
    summary: "Summarise a conversation with AI",
  },
  view(),
  controller.summary,
);

// Link to Partner (docs/guides/partnerships.md §6.15): the caller's own thread, a record they may see in
// Partnerships; the service checks `partnerships` view (mailbox/binding/mail-context.service.js).
route(
  router,
  "get",
  "/threads/:id/partner",
  { params: c.common.IdParams, response: c.interactions.ThreadContext, summary: "The lead or partner a conversation is linked to" },
  view(),
  controller.partnerContext,
);
route(
  router,
  "post",
  "/threads/:id/partner",
  { params: c.common.IdParams, body: c.interactions.ThreadPartnerBind, response: c.interactions.ThreadContext, summary: "Link a conversation to a lead or partner" },
  view(),
  controller.linkPartner,
);
route(
  router,
  "delete",
  "/threads/:id/partner",
  { params: c.common.IdParams, response: c.interactions.ThreadContext, summary: "Unlink a conversation from its lead or partner" },
  view(),
  controller.unlinkPartner,
);

route(
  router,
  "get",
  "/signature",
  { response: mb.MySignature, summary: "My email signature" },
  view(),
  controller.signature,
);
route(
  router,
  "patch",
  "/signature",
  {
    body: mb.MySignatureSave,
    response: mb.MySignature,
    summary: "Change the numbers on my signature",
  },
  requirePermission("mailbox", "edit"),
  controller.saveSignature,
);
route(
  router,
  "post",
  "/signature/preview",
  {
    body: mb.SignaturePreviewRequest,
    response: mb.SignaturePreview,
    summary: "The signature a message would carry",
  },
  view(),
  controller.previewSignature,
);
route(
  router,
  "get",
  "/signature/config",
  { response: mb.SignatureConfig, summary: "The company's signature links" },
  view(),
  configure(),
  controller.signatureConfig,
);
route(
  router,
  "put",
  "/signature/config",
  {
    body: mb.SignatureConfigSave,
    response: mb.SignatureConfig,
    summary: "Set the company's signature links",
  },
  view(),
  configure(),
  controller.saveSignatureConfig,
);

module.exports = { basePath: "/mailbox", surface: "staff", router };
