"use strict";
/**
 * The Expenses Workbook importer, `expense_workbook` (docs/guides/expenses.md §6.9): many paid
 * expenses at once, from the workbook Download Workbook gives (expenses.workbook.js), or from
 * MyCity's expenditure sheet as it is kept today. Every row is written through
 * `expenses.service.recordPaidIn` inside the engine's transaction, so numbering, the budget line,
 * events and audit are a payment's own. Only an `expenses.finance` holder imports: these are paid
 * records.
 *
 * What this file knows that a form does not:
 *
 *  - **The workbook.** Sheet Expenses with its header in row 1 (Ref, Date Paid, Paid To, ...), or
 *    the old sheet: tabs with a DATE OF PAYMENT, PAID TO, DESCRIPTION and AMOUNT header (2025,
 *    2026, hidden or not), a tab with no header taking the columns of the tab before it (Sheet4),
 *    and the Projects tab, whose blocks name the project of the daily rows they repeat. Projects
 *    lines are never rows of their own: they have no date or payee, and most are on a daily tab.
 *    Title and total rows are skipped. extract() reads it all into the importer's fields, so
 *    mapping, Map Values, preview, the error file and revert work as for any sheet.
 *  - **Cleaning** is expenses.clean.js: dates repaired, the description made a purpose with its
 *    items, the payee tidied, the category read by keyword rules (what they cannot place is its
 *    description, mapped on Map Values, where Suggest Categories helps).
 *  - **Matching** (`matchKeys`): the Ref (an EXP number, else a workbook reference), then the
 *    row's fingerprint (`row_key`, for a row with no Ref). A match with the same amount is left
 *    alone. A changed amount waits for Keep File or Keep Hub, and only a workbook record changes;
 *    a request raised in the hub or recorded by Payroll is refused "Change it on the hub".
 *  - **Duplicates.** A new row the same as a request raised in the hub (same payee and amount,
 *    sent within 30 days) waits for Keep File or Keep Hub. Rows of the file with the same date,
 *    payee and amount are flagged and still imported. A salary row for a month Payroll recorded is
 *    left alone.
 *
 * Reverting cancels what the import recorded and lets go of its references, so the same file may
 * be imported again; a changed amount goes back.
 */
const c = require("@mycity/contract");
const { defineImporter } = require("../../shared/import/registry");
const { normalise } = require("../../shared/import/mapping");
const { AppError } = require("../../shared/errors");
const m = require("../../shared/money/money");
const repo = require("./expenses.repo");
const clean = require("./expenses.clean");
const lagos = require("../../shared/time/lagos");
const categories = require("../expense_categories/expense_categories.service");

/** A reference a download gave a new row: the download's number and the row's place (W0012-001). */
const WORKBOOK_REF = /^[A-Za-z]+\d+-\d{3}$/;

/** The reserved category's value on Map Values before Salaries exists. */
const SALARIES_PENDING = "reserved:salaries";

/* ------------------------------------------------------------------ *
 * The workbook (pure)
 * ------------------------------------------------------------------ */

/** The template's columns, in order, by label (expenses.workbook.js writes them). */
const TEMPLATE = ["Ref", "Date Paid", "Paid To", "Payee Type", "Department", "Category", "Description", "Amount", "Payment Method", "Project", "Notes"];

/** Each header the old sheet uses, by the words it is written with. */
const LEGACY = [
  ["date", /^(date of payment|date paid|date|payment date)$/],
  ["payee", /^(paid to|payee|name)$/],
  ["department", /^(department|dept)$/],
  ["method", /^(payment method|method|mode of payment)$/],
  ["description", /^(description|details|purpose|item)$/],
  ["type", /^(category)$/],
  ["amount", /^(amount|amount paid|amount ngn)$/],
  ["notes", /^(notes|note|remarks|comments)$/],
];
const legacyKey = (cell) => (LEGACY.find(([, re]) => re.test(normalise(cell))) || [])[0] || null;

/** Template header columns, by field, on a row; null when the row is not the template's header. */
function templateColumns(row) {
  const at = {};
  (row || []).forEach((cell, i) => {
    const k = TEMPLATE.findIndex((label) => normalise(label) === normalise(cell));
    if (k >= 0 && at[TEMPLATE[k]] === undefined) at[TEMPLATE[k]] = i;
  });
  return ["Date Paid", "Paid To", "Amount", "Description"].every((l) => at[l] !== undefined) ? at : null;
}

/** Old-sheet header columns, by key, on a row; null when the row is not one. */
function legacyColumns(row) {
  const at = {};
  (row || []).forEach((cell, i) => {
    const k = legacyKey(cell);
    if (k && at[k] === undefined) at[k] = i;
  });
  return ["date", "payee", "description", "amount"].every((k) => at[k] !== undefined) ? at : null;
}

const NONE = new Set(["", "n a", "na", "none", "nil", "null"]);
const blankish = (v) => NONE.has(normalise(v)) || /^\.+$/.test(clean.tidy(v));
const cellText = (v) => (v === null || v === undefined || blankish(v) ? null : clean.tidy(v));

/** A money cell as the engine reads money: a number to two places, text as typed. */
const amountOf = (v) => (typeof v === "number" ? v.toFixed(2) : cellText(v));

/** True for a title or total row: "Total to date", "TOTAL AMOUNT SPENT", "BALANCE". */
const isTotalRow = (desc, payee) => /^(total|grand total|sub ?total|balance|amount rec)/i.test(clean.tidy(desc)) || /^total/i.test(clean.tidy(payee));

/**
 * The Projects tab: each block's heading names the project of the lines under it. Answers each
 * line's amount and description, with its project; totals, AMOUNT RECEIVED and BALANCE left out.
 */
function projectLines(sheet) {
  const out = [];
  let project = null;
  for (const r of sheet.rows.slice(1)) {
    const name = cellText((r || [])[0]);
    const amount = (r || [])[1];
    if (name && (amount === null || amount === undefined || amount === "")) {
      project = name.replace(/\s+(funds )?disbursement$/i, "");
      continue;
    }
    if (!name || typeof amount !== "number" || isTotalRow(name, null)) continue;
    out.push({ project, amount: m.toWire(amount), words: normalise(name).replace(/ /g, "") });
  }
  return out;
}

/** The Projects tab, found by its title ("Project Expenditure Sheet") or its name. */
const isProjectsTab = (sheet) => normalise(sheet.name) === "projects" || /project expenditure/i.test(String(((sheet.rows || [])[0] || [])[0] || ""));

/** A daily row's project: a Projects line with its amount whose words it shares, used once. */
function projectFor(lines, amount, description) {
  const words = normalise(description).replace(/ /g, "");
  if (!words) return null;
  const hit = lines.find((l) => !l.used && l.amount === amount && (l.words === words || l.words.includes(words) || words.includes(l.words)));
  if (!hit) return null;
  hit.used = true;
  return hit.project;
}

/** One old-sheet or template row as the importer's fields, before its fingerprint. */
function rowOf(raw, at, kind) {
  const get = (k) => (at[k] === undefined ? null : (raw || [])[at[k]]);
  if (kind === "template") {
    return {
      ref: cellText(get("Ref")),
      dateCell: get("Date Paid"),
      payeeCell: get("Paid To"),
      payee_type: cellText(get("Payee Type")),
      department: cellText(get("Department")),
      category: cellText(get("Category")),
      description: cellText(get("Description")),
      amount: amountOf(get("Amount")),
      payment_method: cellText(get("Payment Method")),
      project: cellText(get("Project")),
      note: cellText(get("Notes")),
    };
  }
  const typeCell = get("type");
  return {
    ref: null,
    dateCell: get("date"),
    payeeCell: get("payee"),
    payee_type: at.type === undefined ? null : clean.payeeTypeOf(typeCell) || cellText(typeCell),
    department: cellText(get("department")),
    category: null,
    description: cellText(get("description")),
    amount: amountOf(get("amount")),
    payment_method: cellText(get("method")),
    project: null,
    note: cellText(get("notes")),
  };
}

const DAY_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = (iso) => `${Number(iso.slice(8, 10))} ${DAY_MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/**
 * The importer's rows from the workbook, each keyed by field, with the notes kept on the batch.
 * Throws for a workbook that is neither the template nor the old sheet.
 * @param {Array<{name: string, rows: Array<Array<*>>, hidden?: boolean}>} sheets
 */
function extract(sheets) {
  const tables = [];
  let last = null;
  const read = [];
  const projects = [];
  for (const sheet of sheets) {
    if (isProjectsTab(sheet)) {
      projects.push(...projectLines(sheet));
      read.push(sheet.name);
      continue;
    }
    const rows = sheet.rows || [];
    let found = null;
    for (let i = 0; i < Math.min(rows.length, 20) && !found; i += 1) {
      const t = templateColumns(rows[i]);
      if (t) found = { at: t, kind: "template", start: i + 1 };
      else {
        const l = legacyColumns(rows[i]);
        if (l) found = { at: l, kind: "legacy", start: i + 1 };
      }
    }
    // A tab with no header of its own (Sheet4) takes the columns of the tab before it, when its rows fit them.
    if (!found && last && last.kind === "legacy") {
      const fits = rows.filter((r) => r && typeof r[last.at.amount] === "number" && cellText(r[last.at.description])).length;
      if (fits && fits >= rows.filter((r) => r && r.some((v) => cellText(v))).length / 2) found = { ...last, start: 0 };
    }
    if (!found) continue;
    last = found;
    tables.push({ sheet, ...found });
    read.push(sheet.hidden ? `${sheet.name} (hidden)` : sheet.name);
  }
  if (!tables.length)
    throw new AppError("IMPORT_NOT_EXPENSES", "This is not the expenses workbook: no sheet has Date Paid, Paid To, Description and Amount", 422);

  const out = [];
  let skipped = 0;
  for (const t of tables) {
    const body = t.sheet.rows.slice(t.start).map((r) => rowOf(r, t.at, t.kind));
    const kept = body.filter((r) => {
      const any = r.description || r.amount || cellText(r.payeeCell);
      if (!any) return false;
      if (isTotalRow(r.description, cellText(r.payeeCell)) || (!r.description && !cellText(r.payeeCell))) {
        skipped += 1;
        return false;
      }
      return true;
    });
    const dates = kept.map((r) => clean.readCellDate(r.dateCell));
    const today = lagos.today();
    const repaired = t.kind === "legacy" ? clean.repairDates(dates) : dates.map((d) => ({ date: d.date, swapped: false }));
    kept.forEach((r, i) => {
      const date = repaired[i].date;
      const cleaned = clean.cleanPurpose(r.description);
      const checks = [];
      if (repaired[i].swapped) checks.push(`Date read as ${longDate(date)}`);
      else if (date && date > today) checks.push("Date Paid is after today");
      out.push({
        ref: r.ref,
        paid_on: date || (cellText(r.dateCell) ? String(r.dateCell instanceof Date ? r.dateCell.toISOString().slice(0, 10) : clean.tidy(r.dateCell)) : null),
        payee_name: clean.cleanPayee(r.payeeCell) || null,
        payee_type: r.payee_type,
        department: r.department,
        category: r.category || clean.categoryFor(cleaned.purpose, cleaned.original) || cleaned.purpose || null,
        purpose: cleaned.purpose || null,
        amount: r.amount,
        payment_method: r.payment_method,
        project: r.project || (r.amount ? projectFor(projects, r.amount, r.description) : null),
        note: r.note,
        original_text: cleaned.original && cleaned.original !== cleaned.purpose ? cleaned.original.slice(0, 2000) : null,
        items: cleaned.items ? cleaned.items.join("\n").slice(0, 2000) : null,
        checks,
        fold: { payee: clean.tidy(r.payeeCell), description: cleaned.original },
      });
    });
  }

  // The fingerprint of a row with no Ref, and the rows of the file alike in date, payee and amount.
  const seen = new Map();
  const alike = new Map();
  out.forEach((row, i) => {
    const rowNumber = i + 2; // the extracted sheet's header is row 1
    if (!row.ref && row.paid_on && /^\d{4}-\d{2}-\d{2}$/.test(row.paid_on)) {
      const base = clean.fingerprint({ paid_on: row.paid_on, payee: row.fold.payee, description: row.fold.description, occurrence: 0 });
      const n = (seen.get(base) || 0) + 1;
      seen.set(base, n);
      row.row_key = clean.fingerprint({ paid_on: row.paid_on, payee: row.fold.payee, description: row.fold.description, occurrence: n });
    }
    // Alike means the same description too: three payments to one person on one day for three events are real.
    const key = `${row.paid_on}|${normalise(row.payee_name)}|${row.amount}|${normalise(row.fold.description)}`;
    if (row.paid_on && row.payee_name && row.amount) {
      if (alike.has(key)) row.checks.push(`Same date, payee, amount and description as row ${alike.get(key)}`);
      else alike.set(key, rowNumber);
    }
  });

  const rows = out.map(({ fold, checks, ...row }) => ({ ...row, checks: checks.length ? checks.join("; ") : null }));
  const notes = [`Read ${read.join(", ")}`];
  if (skipped) notes.push(`${skipped} title and total rows were skipped`);
  const unused = projects.filter((l) => !l.used).length;
  if (projects.length) notes.push(`${projects.length - unused} rows took their project from Projects; ${unused} Projects lines matched no row and were not imported`);
  return { rows, notes };
}

/* ------------------------------------------------------------------ *
 * Writing a row
 * ------------------------------------------------------------------ */

const rowError = (field, message) => new AppError("VALIDATION_FAILED", message, 422, { [field]: [message] });
const note = (field, message) => ({ field, message });

/** A row waiting for Keep File or Keep Hub (Choices on a row). */
function choiceNeeded(message) {
  const err = new AppError("IMPORT_CHOICE_NEEDED", message, 409);
  err.choice = { file: "Keep File", system: "Keep Hub" };
  return err;
}

const naira = (v) => `₦${m.money(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

/** The category id a row names: Map Values' pick or the name matched, Salaries made when first named. */
async function categoryIdOf(client, value, actor) {
  if (value === SALARIES_PENDING) return categories.ensureReserved(client, "salaries", actor);
  return value;
}

/** A new row, recorded; or left out where Payroll or the hub already holds it. */
async function writeNew(client, values, ctx, notes) {
  const choice = ctx.choiceOf ? ctx.choiceOf(ctx.row_number) : null;
  const categoryId = await categoryIdOf(client, values.category, ctx.actor);
  const salariesId = await categories.reservedId(client, "salaries");
  if (salariesId && categoryId === salariesId) {
    const payroll = await repo.salariesOfMonth(client, values.paid_on.slice(0, 7), "payroll");
    if (payroll) return { id: payroll.expense_request_id, action: "none", notes: [...notes, note("category", `Already recorded by Payroll as ${payroll.number}`)] };
  }
  const payee = values.payee_name;
  const dup = await repo.hubDuplicateOf(client, { payee_name: payee, amount: values.amount, paid_on: values.paid_on });
  if (dup && choice === "system") return { id: dup.expense_request_id, action: "none", notes: [...notes, note("amount", `Left out: kept ${dup.number}`)] };
  if (dup && choice !== "file") throw choiceNeeded(`Same payee and amount as ${dup.number}`);
  const payeeType = values.payee_type || ((await repo.isStaffName(client, payee)) ? "staff" : "vendor");
  const ref = values.ref && WORKBOOK_REF.test(values.ref) ? values.ref.toUpperCase() : null;
  if (values.ref && !ref) notes.push(note("ref", `Ref ${values.ref} is not one this hub gave; recorded with a new number`));
  const made = await require("./expenses.service").recordPaidIn(
    client,
    ctx.actor,
    {
      paid_on: values.paid_on,
      payee_name: payee,
      payee_type: payeeType,
      department_id: values.department || null,
      expense_category_id: categoryId,
      purpose: values.purpose,
      amount: values.amount,
      payment_method: values.payment_method || null,
      project_id: values.project || null,
      note: values.note || null,
      original_text: values.original_text || null,
      items: values.items ? values.items.split("\n").filter(Boolean) : null,
      workbook_ref: ref,
      source_key: ref ? null : values.row_key || null,
    },
    { source: "workbook" },
  );
  return { id: made.expense_request_id, action: "create", notes };
}

/** A row matched in the hub: unchanged, or its amount decided by the person. */
async function writeMatched(client, values, ctx, notes) {
  const was = ctx.existing.values;
  const id = ctx.existing.id;
  if (m.compare(was.amount, values.amount) === 0) return { id, action: "none", notes };
  if (was.source !== "workbook" || was.status !== "disbursed")
    throw rowError("amount", `Change it on the hub: ${was.number} holds ${naira(was.amount)}`);
  const choice = ctx.choiceOf ? ctx.choiceOf(ctx.row_number) : null;
  if (choice === "system") return { id, action: "none", notes: [...notes, note("amount", `Kept ${naira(was.amount)} on ${was.number}`)] };
  if (choice !== "file") throw choiceNeeded(`Amount differs: ${was.number} holds ${naira(was.amount)}, the file ${naira(values.amount)}`);
  await require("./expenses.service").changeRecordedAmountIn(client, ctx.actor, id, values.amount);
  return { id, action: "update", notes, diff: { amount: [m.toWire(was.amount), m.toWire(values.amount)] } };
}

/* ------------------------------------------------------------------ *
 * The importer
 * ------------------------------------------------------------------ */

const PAYEE_TYPES = [
  { value: "staff", label: "Staff", aliases: ["employee", "team"] },
  { value: "vendor", label: "Vendor", aliases: ["creator", "supplier", "fastes finger", "fastest finger", "winner"] },
  { value: "partner", label: "Partner", aliases: ["partnership"] },
  { value: "task_team", label: "Task Team", aliases: ["dtt", "dtts", "door to door", "task force"] },
];

const PAYMENT_METHODS = [
  { value: "bank_transfer", label: "Bank Transfer", aliases: ["transfer", "bank", "online transfer"] },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card", aliases: ["pos", "debit card"] },
  { value: "other", label: "Other" },
];

/** Every category a row may name, Salaries among them (made when first used). */
async function categoryChoices(client) {
  const offered = await categories.offeredForSuggestion(client, { withReserved: true });
  const out = offered.map((x) => ({ value: x.id, label: x.name }));
  if (!(await categories.reservedId(client, "salaries"))) out.push({ value: SALARIES_PENDING, label: "Salaries" });
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

const FIELDS = [
  { key: "ref", label: "Ref", max: 40, hint: "EXP-0457 from the hub, W0012-001 from a download" },
  { key: "row_key", label: "Row Key", max: 400, hint: "Made by the import for a row with no Ref" },
  { key: "paid_on", label: "Date Paid", type: "date", required: true, example: "04/12/2025" },
  { key: "payee_name", label: "Paid To", required: true, max: 150, example: "Inside Radio" },
  { key: "payee_type", label: "Payee Type", type: "enum", options: PAYEE_TYPES, mapValues: { kind: "list" } },
  {
    key: "department",
    label: "Department",
    type: "reference",
    ref: "department",
    missing: "leave",
    mapValues: { kind: "list", choices: (client) => repo.departmentChoices(client) },
  },
  {
    key: "category",
    label: "Category",
    type: "reference",
    ref: "expense_category",
    required: true,
    mapValues: { kind: "list", choices: (client) => categoryChoices(client) },
  },
  { key: "purpose", label: "Description", required: true, max: 200, example: "Transport · MTN Office, day 1" },
  { key: "amount", label: "Amount", type: "money", required: true, example: "27700.00" },
  { key: "payment_method", label: "Payment Method", type: "enum", options: PAYMENT_METHODS, mapValues: { kind: "list" } },
  {
    key: "project",
    label: "Project",
    type: "reference",
    ref: "project",
    missing: "leave",
    mapValues: { kind: "list", choices: (client) => repo.projectChoices(client) },
  },
  { key: "note", label: "Notes", max: 500 },
  { key: "original_text", label: "Description As Typed", max: 2000 },
  { key: "items", label: "Items", max: 2000 },
  { key: "checks", label: "Checks", max: 1000 },
];

defineImporter({
  key: "expense_workbook",
  label: "Expenses Workbook",
  permission: ["expenses", "create"],
  capability: "expenses.finance",
  entity: "expense",
  schema: c.expenses.ExpenseImportRow,
  matchKeys: ["ref", "row_key"],
  fields: FIELDS,
  extract,
  readsHidden: true,

  async find(client, { key, value }) {
    const hit = key === "ref" ? await repo.matchByRef(client, value) : await repo.matchBySourceKey(client, value);
    if (!hit || hit.status === "cancelled") return null;
    return { id: hit.expense_request_id, values: { amount: hit.amount, source: hit.source, status: hit.status, number: hit.number } };
  },

  async resolve(client, field, value) {
    if (field.key === "department") return repo.departmentIdByName(client, value);
    if (field.key === "project") return repo.projectIdByName(client, value);
    if (field.key === "category") {
      const hit = (await categoryChoices(client)).find((o) => normalise(o.label) === normalise(value));
      return hit ? hit.value : null;
    }
    return null;
  },

  async write(client, values, ctx) {
    const notes = values.checks ? values.checks.split("; ").map((msg) => note(msg.startsWith("Date") ? "paid_on" : "amount", msg)) : [];
    return ctx.existing ? writeMatched(client, values, ctx, notes) : writeNew(client, values, ctx, notes);
  },

  async archive(client, id, ctx) {
    await require("./expenses.service").archiveRecordedIn(client, ctx.actor, id);
  },

  // A changed amount goes back to what it was.
  async restore(client, id, before, ctx) {
    if (before && before.amount) await require("./expenses.service").changeRecordedAmountIn(client, ctx.actor, id, before.amount);
  },
});

module.exports = { WORKBOOK_REF, FIELDS, extract, templateColumns, legacyColumns, projectLines, TEMPLATE, SALARIES_PENDING };
