"use strict";
/**
 * The expenses workbook and each month's salaries end to end (docs/guides/expenses.md §6.9, §6.10):
 * the real migrations on a throwaway database, the whole app through HTTP, every response parsed with
 * its contract (APP_ENV=test). The old sheet imported once and never twice, a changed amount and a
 * likely duplicate held for Keep File or Keep Hub, Salaries kept off New Request, an import reverted,
 * Download Workbook read back, and Payroll's month recorded once.
 *
 *   RUN_DB_TESTS=1 DATABASE_URL=postgres://user:pass@127.0.0.1:5432/mycity_test npx jest tests/integration/expenses-workbook
 *
 * Every person, payee and amount here is invented; MyCity's own sheet is never committed.
 */
const ExcelJS = require("exceljs");
const { config } = require("../../src/config/env");
const { pool } = require("../../src/config/db");

jest.mock("../../src/jobs/queues", () => ({
  enqueue: jest.fn(async () => ({ id: "1" })),
  getQueue: jest.fn(() => ({ getDelayed: async () => [] })),
  closeQueues: jest.fn(async () => {}),
  DEFAULTS: {},
}));

const { rebuild } = require("./helpers/schema");
const { buildApp } = require("../../src/app");
const outbox = require("../../src/shared/events/outbox");
const { readSheets } = require("../../src/shared/spreadsheet/parse");
const storage = require("../../src/services/storage/storage.service");
const { q, one, drain, harness } = require("./helpers/ai-actions");

const describeDb = String(config.DB_NAME || "").endsWith("_test") ? describe : describe.skip;
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** The old sheet's layout: a title, a total, its header, then rows. */
async function oldSheet(rows) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("2026");
  ws.getRow(1).values = ["Daily Expenditure Sheet"];
  ws.getRow(3).values = [null, "DATE OF PAYMENT", "PAID TO", "DEPARTMENT", "PAYMENT METHOD", "DESCRIPTION", "CATEGORY", "AMOUNT", "NOTES"];
  rows.forEach((r, i) => (ws.getRow(i + 4).values = [null, ...r]));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const ROWS = [
  ["05/02/2026", "Chuks Stores", "Marketing/Sales", "BANK TRANSFER", "Logistics to Polo Club", "Staff", 9000],
  ["06/02/2026", "IKEJA PRINTS", "Marketing/Sales", "BANK TRANSFER", "Printing of 200 jotters", "Vendor", 45000],
  ["07/02/2026", "Kola Ade", "N/A", "BANK TRANSFER", "Round table hosting", "Staff", 12000],
  ["27/02/2026", "Staff", "N/A", "BANK TRANSFER", "Salary for February", "Staff", 900000],
];
/** The same sheet once Ikeja Prints' amount was corrected in it. */
const CHANGED = ROWS.map((r, i) => (i === 1 ? [...r.slice(0, 6), 47000] : r));

describeDb("the expenses workbook and salaries against the real migrations", () => {
  let app;
  let h;
  const cat = {};
  let keptFileBatch;

  const upload = (who, buffer) =>
    h.as(who).post("/imports").field("importer_key", "expense_workbook").attach("file", buffer, { filename: "expenditure.xlsx", contentType: XLSX });

  /** Upload, take the columns as found, answer Map Values; the batch id. */
  const prepare = async (buffer, values) => {
    const up = await upload("ops", buffer);
    expect([up.status, up.body.error]).toEqual([201, undefined]);
    const fields = Object.fromEntries(up.body.mapping.columns.map((col) => [String(col.index), col.field]));
    expect((await h.as("ops").put(`/imports/${up.body.import_batch_id}/mapping`).send({ fields })).status).toBe(200);
    if (values) {
      const set = await h.as("ops").put(`/imports/${up.body.import_batch_id}/values`).send({ values });
      expect([set.status, set.body.error]).toEqual([200, undefined]);
    }
    return up.body.import_batch_id;
  };
  const preview = async (id) => {
    const res = await h.as("ops").post(`/imports/${id}/preview`).send({});
    expect([res.status, res.body.error]).toEqual([200, undefined]);
    return res.body.stats;
  };
  const rows = async (id, status) => (await h.as("ops").get(`/imports/${id}/rows${status ? `?status=${status}` : ""}`)).body.data;
  const VALUES = () => ({ department: { "Marketing/Sales": { to: null } }, category: { "Round table hosting": { to: cat.office } } });

  beforeAll(async () => {
    await rebuild(pool, config.DB_NAME);
    outbox.markReady();
    ({ app } = buildApp({ strict: true, accessLog: false }));
    h = harness(app);
    await h.makePeople([
      { who: "ceo", first: "Amaka", last: "Eze", email: "ceo@mycity.test", job: "Chief Executive Officer", role: "management", ceo: true, password: "Chief#Officer26" },
      { who: "ops", first: "Ada", last: "Obi", email: "ops@mycity.test", job: "Operations & People Lead", role: "operations_people", password: "Opera!ions2026", department: "Operations" },
      { who: "staff", first: "Musa", last: "Danjuma", email: "staff@mycity.test", job: "Field Officer", role: "employee", password: "Field#Officer2026", department: "Programmes" },
    ]);
    await q("UPDATE employee SET line_manager_id = $1 WHERE employee_id = $2", [h.people.ceo.employee_id, h.people.staff.employee_id]);
    const made = await h.as("ops").post("/expense-categories/suggested").send({});
    expect(made.status).toBe(200);
    for (const c of made.body.data) {
      if (c.name === "Office and Admin") cat.office = c.expense_category_id;
      if (c.name === "Travel and Transport") cat.travel = c.expense_category_id;
    }
    await drain();
  }, 120_000);

  afterAll(async () => {
    await require("../../src/shared/observability/error-reporter").flush();
    await pool.end();
  });

  test("only an expenses.finance holder imports the workbook", async () => {
    const res = await upload("staff", await oldSheet(ROWS));
    expect(res.status).toBe(403);
  });

  test("the old sheet is imported as paid expenses, cleaned, Salaries made and kept off New Request", async () => {
    const first = await prepare(await oldSheet(ROWS), VALUES());
    const stats = await preview(first);
    expect(stats).toMatchObject({ create: 4, error: 0, duplicate: 0 });
    const done = await h.as("ops").post(`/imports/${first}/commit`).send({});
    expect([done.status, done.body.error]).toEqual([200, undefined]);
    const made = (await q("SELECT number, purpose, payee_name, payee_type, status, source, source_key, amount::text, original_text FROM expense_request ORDER BY disbursed_at")).rows;
    expect(made).toHaveLength(4);
    expect(made.every((r) => r.status === "disbursed" && r.source === "workbook" && /^EXP-/.test(r.number) && r.source_key)).toBe(true);
    expect(made[0]).toMatchObject({ purpose: "Transport · Polo Club", payee_name: "Chuks Stores", payee_type: "staff", amount: "9000.00", original_text: "Logistics to Polo Club" });
    expect(made[1]).toMatchObject({ purpose: "Printing · 200 jotters", payee_name: "Ikeja Prints", payee_type: "vendor" });
    // Recorded, not requested: never the importer's own request, listed under Recorded.
    expect((await h.as("ops").get("/expenses/mine")).body.data).toHaveLength(0);
    expect((await h.as("ops").get("/expenses/mine/summary")).body.disbursed_this_year).toBe("0.00");
    expect((await h.as("ops").get("/expenses?recorded=true")).body.data).toHaveLength(4);
    // One Paid list: asked with recorded=true, Disbursements lists them as paid, marked, never Reference Missing.
    const paid = (await h.as("ops").get("/disbursements?recorded=true")).body.data;
    expect(paid).toHaveLength(4);
    expect(paid.every((d) => d.source === "workbook" && d.disbursement_id === null && d.reference_missing === false && /^EXP-/.test(d.number))).toBe(true);
    expect(paid.map((d) => d.paid_on).sort()[0]).toBe("2026-02-05");
    expect((await h.as("ops").get("/disbursements")).body.data).toHaveLength(0);
    expect((await h.as("ops").get("/disbursements?recorded=true&reference_missing=true")).body.data).toHaveLength(0);
    expect((await h.as("ops").get("/expenses?recorded=false")).body.data).toHaveLength(0);
    const salaries = await one("SELECT expense_category_id, reserved FROM expense_category WHERE reserved = 'salaries'");
    expect(salaries).toBeTruthy();
    cat.salaries = salaries.expense_category_id;
    const offered = await h.as("staff").get("/expense-categories?requestable=true");
    expect(offered.body.data.map((c) => c.name)).not.toContain("Salaries");
    const refused = await h.as("staff").post("/expenses/mine").send({ purpose: "Pay", expense_category_id: cat.salaries, lines: [{ description: "Pay", quantity: "1", unit_price: "100.00" }], payee_type: "staff", uses_profile_account: true, submit: false });
    expect(refused.body.error.code).toBe("CATEGORY_UNAVAILABLE");
    const renamed = await h.as("ops").patch(`/expense-categories/${cat.salaries}`).send({ name: "Wages" });
    expect(renamed.body.error.code).toBe("CATEGORY_RESERVED");
  });

  test("the same file again changes nothing: every row is counted and left alone", async () => {
    const id = await prepare(await oldSheet(ROWS), VALUES());
    expect(await preview(id)).toMatchObject({ create: 0, update: 0, unchanged: 4, error: 0 });
  });

  test("a changed amount waits for Keep File or Keep Hub, and Keep File changes the record", async () => {
    const id = await prepare(await oldSheet(CHANGED), VALUES());
    keptFileBatch = id;
    expect(await preview(id)).toMatchObject({ error: 1, unchanged: 3 });
    const [waiting] = await rows(id, "error");
    expect(waiting.problems[0]).toMatchObject({ choice: true, choice_labels: { file: "Keep File", system: "Keep Hub" } });
    expect(waiting.problems[0].message).toMatch(/Amount differs/);
    const kept = await h.as("ops").put(`/imports/${id}/choices`).send({ choices: { [String(waiting.row_number)]: "file" } });
    expect([kept.status, kept.body.status]).toEqual([200, "mapped"]);
    expect(await preview(id)).toMatchObject({ update: 1, error: 0 });
    expect((await rows(id, "change"))[0]).toMatchObject({ choice: "file", diff: { amount: ["45000.00", "47000.00"] } });
    expect((await h.as("ops").post(`/imports/${id}/commit`).send({})).status).toBe(200);
    expect((await one("SELECT amount::text FROM expense_request WHERE payee_name = 'Ikeja Prints'")).amount).toBe("47000.00");
  });

  test("a row the same as a request raised in the hub waits; Keep Hub leaves it out", async () => {
    const raised = await h.as("staff").post("/expenses/mine").send({
      purpose: "Hall hire",
      expense_category_id: cat.travel,
      lines: [{ description: "Hall", quantity: "1", unit_price: "15000.00" }],
      payee_type: "vendor",
      payee_name: "Lekki Hall",
      bank_name: "GTBank",
      account_name: "Lekki Hall Ltd",
      account_number: "0123456789",
      submit: true,
    });
    expect([raised.status, raised.body.error]).toEqual([201, undefined]);
    const today = require("../../src/shared/time/lagos").today();
    const day = `${today.slice(8, 10)}/${today.slice(5, 7)}/${today.slice(0, 4)}`;
    const id = await prepare(await oldSheet([...CHANGED, [day, "LEKKI HALL", "N/A", "BANK TRANSFER", "Hall hire", "Vendor", 15000]]), {
      ...VALUES(),
      category: { "Round table hosting": { to: cat.office }, "Hall hire": { to: cat.office } },
    });
    expect(await preview(id)).toMatchObject({ error: 1 });
    const [waiting] = await rows(id, "error");
    expect(waiting.problems[0].message).toBe(`Same payee and amount as ${raised.body.number}`);
    await h.as("ops").put(`/imports/${id}/choices`).send({ choices: { [String(waiting.row_number)]: "system" } });
    expect(await preview(id)).toMatchObject({ create: 0, error: 0 });
  });

  test("Revert puts back an amount Keep File changed", async () => {
    const res = await h.as("ops").post(`/imports/${keptFileBatch}/revert`).send({});
    expect([res.status, res.body.error]).toEqual([200, undefined]);
    expect((await one("SELECT amount::text FROM expense_request WHERE payee_name = 'Ikeja Prints'")).amount).toBe("45000.00");
  });

  test("Revert cancels what an import recorded and lets go of its fingerprint, so the file imports again", async () => {
    const sheet = await oldSheet([["10/03/2026", "Bola Hire", "N/A", "BANK TRANSFER", "Transport to Ikoyi", "Vendor", 7000]]);
    const id = await prepare(sheet, {});
    expect(await preview(id)).toMatchObject({ create: 1, error: 0 });
    expect((await h.as("ops").post(`/imports/${id}/commit`).send({})).status).toBe(200);
    const res = await h.as("ops").post(`/imports/${id}/revert`).send({});
    expect([res.status, res.body.error]).toEqual([200, undefined]);
    expect(await one("SELECT status, source_key, workbook_ref FROM expense_request WHERE payee_name = 'Bola Hire'")).toEqual({ status: "cancelled", source_key: null, workbook_ref: null });
    const again = await prepare(sheet, {});
    expect(await preview(again)).toMatchObject({ create: 1, error: 0 });
    expect((await h.as("ops").post(`/imports/${again}/commit`).send({})).status).toBe(200);
  });

  test("Download Workbook: every expense under its EXP number, locked, with blank rows that number themselves", async () => {
    expect((await h.as("staff").post("/expenses/workbook").send({})).status).toBe(403);
    const res = await h.as("ops").post("/expenses/workbook").send({});
    expect([res.status, res.body.status]).toEqual([202, "pending"]);
    await drain();
    const doc = await one("SELECT storage_key, original_name FROM document WHERE document_id = $1", [res.body.document_id]);
    expect(doc.storage_key).toBeTruthy();
    expect(doc.original_name).toMatch(/expenses-workbook-w0001/);
    const book = await readSheets({ buffer: await storage.get(doc.storage_key), filename: "w.xlsx" });
    const sheet = book.sheets.find((s) => s.name === "Expenses");
    expect(sheet.rows[0]).toEqual(["Ref", "Date Paid", "Paid To", "Payee Type", "Department", "Category", "Description", "Amount", "Payment Method", "Project", "Notes"]);
    const refs = sheet.rows.slice(1).map((r) => r[0]).filter((v) => typeof v === "string" && v.startsWith("EXP-"));
    expect(refs).toHaveLength(6); // four imported, one raised in the hub, one imported again after a revert
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await storage.get(doc.storage_key));
    const ws = wb.getWorksheet("Expenses");
    expect(ws.sheetProtection).toBeTruthy();
    const firstBlank = refs.length + 2;
    expect(ws.getCell(`A${firstBlank}`).formula).toMatch(/W0001-/);
    expect(ws.getCell(`B${firstBlank}`).protection).toMatchObject({ locked: false });
  });

  describe("each month's salaries", () => {
    const service = () => require("../../src/modules/expenses/expenses.service");
    const paidRun = async (period, paidOn, net) => {
      const row = await one(
        `INSERT INTO payroll_run (number, period, status, headcount, net_total, paid_on, paid_by)
         VALUES ($1, $2, 'paid', 3, $3, $4, $5) RETURNING payroll_run_id`,
        [`PAY-${period.slice(0, 7)}`, period, net, paidOn, h.people.ops.user_id],
      );
      return row.payroll_run_id;
    };

    test("a month the workbook brought salaries for is not recorded again by Payroll", async () => {
      const run = await paidRun("2026-02-01", "2026-02-27", "910000.00");
      expect(await service().recordSalariesFromRun(run, h.people.ops.user_id)).toMatchObject({ recorded: false, reason: "workbook_month" });
    });

    test("Payroll's paid month is one request under Salaries, recorded once, and no event carries its amount", async () => {
      const run = await paidRun("2026-03-01", "2026-03-28", "1200000.00");
      expect(await service().recordSalariesFromRun(run, h.people.ops.user_id)).toMatchObject({ recorded: true });
      expect(await service().recordSalariesFromRun(run, h.people.ops.user_id)).toMatchObject({ recorded: false, reason: "already_recorded" });
      const rec = await one(
        "SELECT er.expense_request_id, er.purpose, er.amount::text, er.source, er.status, er.payee_name, ec.reserved FROM expense_request er JOIN expense_category ec USING (expense_category_id) WHERE er.source = 'payroll'",
      );
      expect(rec).toMatchObject({ purpose: "Salaries · March 2026", amount: "1200000.00", source: "payroll", status: "disbursed", payee_name: "Staff payroll", reserved: "salaries" });
      const line = await one("SELECT description FROM expense_request_line WHERE expense_request_id = $1", [rec.expense_request_id]);
      expect(line.description).toBe("Net pay, 3 people");
      const ev = await one("SELECT payload FROM event_log WHERE event_key = 'expense_request.recorded' AND entity_id = $1", [rec.expense_request_id]);
      expect(ev.payload).not.toHaveProperty("amount");
    });

    test("a workbook salary row for a month Payroll recorded is counted and left alone", async () => {
      const id = await prepare(await oldSheet([["30/03/2026", "Staff", "N/A", "BANK TRANSFER", "Salary for March", "Staff", 1200000]]), {});
      expect(await preview(id)).toMatchObject({ create: 0, error: 0 });
      const [row] = await rows(id);
      expect(row.problems.map((p) => p.message).join(" ")).toMatch(/Already recorded by Payroll/);
    });
  });
});
