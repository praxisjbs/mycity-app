"use strict";
/**
 * Download Workbook on Expenses · Disbursements (docs/guides/expenses.md §6.9 rules 1 and 2): the
 * branded expenses workbook with every expense already in the hub, and blank rows below them to add
 * more, which the Expenses Workbook importer (expenses.import.js) reads back. The file is made for
 * the person who pressed it and downloaded on their device (docs/guides/foundation.md §6.12): the
 * request reserves it and numbers the download (W0012), the outbox handler builds it.
 *
 * Sheet Expenses: row 1 its header, then one row a request, newest paid first, read 25 a page. A
 * request raised in the hub, or recorded from an earlier workbook or from Payroll, shows its EXP
 * number under Ref (a workbook row's own reference in Notes). The header and those rows are locked;
 * below them, blank rows with their dropdowns, a date and an amount checked, and a Ref made as the
 * row is filled: the download's number and the row's place (W0012-001).
 */
const crypto = require("node:crypto");
const { pool } = require("../../config/db");
const { config } = require("../../config/env");
const { emit } = require("../../shared/events/emit");
const exportFiles = require("../../shared/documents/exports");
const numbering = require("../../shared/numbering/numbering");
const { exportFilename } = require("../../shared/spreadsheet/cells");
const repo = require("./expenses.repo");

/** The most rows one download holds. */
const ROW_CEILING = 20000;

/** Blank rows to fill below the hub's rows. */
const BLANK_ROWS = 500;

const PAYEE_TYPE = { staff: "Staff", vendor: "Vendor", partner: "Partner", task_team: "Task Team" };
const PAYMENT_METHOD = { bank_transfer: "Bank Transfer", cash: "Cash", card: "Card", other: "Other" };

/** The template's columns, in the order the importer reads them (expenses.import.js TEMPLATE). */
function columnsFor(prefix, firstBlank) {
  return [
    {
      key: "ref",
      header: "Ref",
      width: 14,
      // The download's number and the row's place under the hub's rows, once anything is typed on it.
      blankFormula: (r) => `IF(COUNTA(B${r}:K${r})=0,"","${prefix}-"&TEXT(ROW()-${firstBlank - 1},"000"))`,
    },
    { key: "paid_on", header: "Date Paid", format: "date", width: 13, validate: { type: "date" } },
    { key: "payee_name", header: "Paid To", width: 26 },
    { key: "payee_type", header: "Payee Type", width: 13, refColumn: "Payee Type" },
    { key: "department", header: "Department", width: 22, refColumn: "Department" },
    { key: "category", header: "Category", width: 26, refColumn: "Category" },
    { key: "description", header: "Description", width: 48, wrap: true },
    { key: "amount", header: "Amount", format: "money", width: 16, validate: { type: "decimal", min: 0.01 } },
    { key: "payment_method", header: "Payment Method", width: 16, refColumn: "Payment Method" },
    { key: "project", header: "Project", width: 24, refColumn: "Project" },
    { key: "note", header: "Notes", width: 32, wrap: true },
  ];
}

/** One request as a workbook row: its lines listed in Description when it has several. */
function rowOf(r) {
  const lines = Array.isArray(r.lines) ? r.lines : [];
  const listed = lines.length > 1 ? `${r.purpose}: ${lines.map((l) => l.description).join("; ")}` : r.purpose;
  const notes = [r.workbook_ref, r.note].filter(Boolean).join(". ");
  return {
    ref: r.number,
    paid_on: r.paid_on,
    payee_name: r.payee_name,
    payee_type: PAYEE_TYPE[r.payee_type] || null,
    department: r.department,
    category: r.category,
    description: listed,
    amount: r.amount,
    payment_method: PAYMENT_METHOD[r.payment_method] || null,
    project: r.project,
    note: notes || null,
  };
}

/** Every expense the download lists, 25 a page, up to ROW_CEILING. */
async function gather(db = pool) {
  const rows = [];
  let page = await repo.workbookPage(db, { page: 1 });
  rows.push(...page.data.map(rowOf));
  while (page.page.has_next && rows.length < ROW_CEILING) {
    page = await repo.workbookPage(db, { page: page.page.number + 1 });
    rows.push(...page.data.map(rowOf));
  }
  return { rows: rows.slice(0, ROW_CEILING), total: page.page.total };
}

/** The Reference sheet's lists, which the blank rows' dropdowns offer. */
async function referenceLists(db = pool) {
  const categories = require("../expense_categories/expense_categories.service");
  const offered = await categories.offeredForSuggestion(db, { withReserved: true });
  const names = offered.map((x) => x.name);
  if (!names.includes("Salaries")) names.push("Salaries");
  return [
    { title: "Payee Type", values: Object.values(PAYEE_TYPE) },
    { title: "Department", values: (await repo.departmentChoices(db)).map((d) => d.label) },
    { title: "Category", values: names.sort((a, b) => a.localeCompare(b)) },
    { title: "Payment Method", values: Object.values(PAYMENT_METHOD) },
    { title: "Project", values: (await repo.projectChoices(db)).map((p) => p.label) },
  ];
}

/** POST /expenses/workbook: number the download and reserve its file, built by the worker after commit. */
async function requestWorkbook(actor) {
  const client = await pool.connect();
  try {
    return await require("../../shared/db/tx").atomically(client, async () => {
      const { EVENTS, WORKBOOK_DOC_TYPE } = require("./expenses.events");
      const { number } = await numbering.allocate(client, "expense_workbook");
      const doc = await exportFiles.reserve(client, {
        doc_type: WORKBOOK_DOC_TYPE,
        entity: { type: WORKBOOK_DOC_TYPE, id: crypto.randomUUID() },
        file_name: exportFilename({ base: `expenses-workbook-${number.toLowerCase()}`, env: config.APP_ENV, extension: "xlsx" }),
        title: `Expenses Workbook ${number}`,
        actor,
      });
      await emit(client, {
        key: EVENTS.EXPENSE_WORKBOOK_REQUESTED,
        entity: { type: doc.entity_type, id: doc.entity_id },
        actor,
        payload: { number, requested_by: actor.user_id, document_id: doc.document_id },
      });
      return exportFiles.present(doc);
    });
  } finally {
    client.release();
  }
}

/** The outbox handler: the workbook built into the file the request reserved, for a finance holder still. */
async function buildWorkbookFile(event, ctx) {
  const { buildWorkbook } = require("../../shared/spreadsheet/build");
  const { workbookContext } = require("../../shared/spreadsheet/context");
  const grantsCache = require("../../shared/rbac/grants-cache");
  const { scopeFor } = require("../../middleware/rbac");
  const p = event.payload || {};
  if (!p.document_id) return;
  const reader = await grantsCache.getAuthUser(pool, p.requested_by || event.actor_user_id);
  if (!reader || reader.status !== "active") return exportFiles.fail(p.document_id, "The person who asked is no longer active.");
  const may = await scopeFor(reader, "expenses", "export");
  const held = reader.is_ceo === true || (await grantsCache.getCapabilities(pool, reader.user_id)).includes("expenses.finance");
  if (!may || !held) return exportFiles.fail(p.document_id, "The person who asked can no longer download the expenses workbook.");
  await exportFiles.make(p.document_id, ctx, async () => {
    const { rows, total } = await gather();
    const firstBlank = rows.length + 2;
    return buildWorkbook({
      sheets: [
        {
          name: "Expenses",
          title: `Expenses Workbook ${p.number}`,
          columns: columnsFor(p.number, firstBlank),
          rows,
          blankRows: BLANK_ROWS,
          validateRows: firstBlank + BLANK_ROWS - 1,
          freeze: { y: 1 },
        },
      ],
      reference: await referenceLists(),
      context: workbookContext({
        actor: { name: reader.display_name },
        title: `Expenses Workbook ${p.number}`,
        lines: [["Expenses", total > rows.length ? `The first ${rows.length} of ${total}` : String(rows.length)]],
      }),
      cover: true,
    });
  });
}

module.exports = { columnsFor, rowOf, gather, referenceLists, requestWorkbook, buildWorkbookFile, BLANK_ROWS, ROW_CEILING };
