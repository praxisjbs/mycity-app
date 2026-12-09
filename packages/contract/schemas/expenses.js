"use strict";
/**
 * Expense requests (docs/guides/expenses.md §3, §5, §6.1, §6.2): what a person asks money for,
 * line by line, who it is paid to, and where it waits.
 *
 * ESS · My Requests reads and writes the caller's own under /expenses/mine; Expenses · Approvals
 * and the lists read everyone within the caller's `expenses` scope under /expenses. A request is
 * decided in its approval (`expenses.request`, schemas/workflow.js), never by an expense route of
 * its own, so a request carries the id of the approval it waits on; the screen reads the chain
 * from GET /workflow/instances/:id.
 *
 * Statuses (the contract's spelling is the table's CHECK, migration 8010):
 *   draft           saved, not sent
 *   submitted       with its approval: the line manager, then Operations & People
 *   sent_back       returned to the requester to change and send again
 *   approved        Operations & People approved it; waiting to be put in a requisition
 *   in_requisition  in a requisition the CEO has not decided
 *   authorised      the CEO approved its requisition; waiting to be paid
 *   disbursed       paid
 *   rejected, cancelled
 *
 * Money is a two-place string, NGN only (shared/money). A line's amount is quantity times unit
 * price; the request's amount is the sum of its lines, both worked out by the service.
 */
const { z } = require("zod");
const {
  uuid,
  text,
  optionalText,
  isoDate,
  isoDateTime,
  money,
  blank,
  listQuery,
  Paged,
} = require("./common");
const { PersonRef } = require("./organisation");
const { DocumentRef } = require("./documents");

const ExpenseStatus = z.enum([
  "draft",
  "submitted",
  "sent_back",
  "approved",
  "in_requisition",
  "authorised",
  "disbursed",
  "rejected",
  "cancelled",
]);

/** Who the money goes to. Staff may use the bank account on their employee record. */
const PayeeType = z.enum(["staff", "vendor", "partner", "task_team"]);

/** Where a request came from (guide §6.9, §6.10): raised in the hub, imported from the workbook, or recorded by Payroll. */
const ExpenseSource = z.enum(["hub", "workbook", "payroll"]);

/** How a paid expense recorded from the workbook was paid. */
const PaymentMethod = z.enum(["bank_transfer", "cash", "card", "other"]);

/** A query-string boolean: "true" or "false". */
const flag = z.enum(["true", "false"]).transform((v) => v === "true");

/** A quantity: a positive number with at most two places, sent as a string like money. */
const quantity = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "must be a number like 2 or 1.5");

/* ------------------------------------------------------------------ *
 * Reading
 * ------------------------------------------------------------------ */

const ExpenseLine = z
  .object({
    expense_request_line_id: uuid,
    position: z.number().int().min(1),
    description: z.string(),
    quantity: z.string(),
    unit_price: money,
    amount: money,
  })
  .strict();

/** One request as a list row shows it. */
const ExpenseRow = z
  .object({
    expense_request_id: uuid,
    number: z.string(),
    purpose: z.string(),
    amount: money,
    status: ExpenseStatus,
    waiting_on: z.string().nullable(),
    category: z.string(),
    project: z.string().nullable(),
    requester: PersonRef,
    payee_type: PayeeType,
    over_budget: z.boolean(),
    submitted_at: isoDateTime.nullable(),
  })
  .strict();

/**
 * Another request that may be the same one (guide §6.8): sent by the same requester or to the same
 * account number, for the same amount, within 30 days, and not cancelled or rejected.
 */
const ExpenseDuplicateRef = z
  .object({
    expense_request_id: uuid,
    number: z.string(),
    purpose: z.string(),
    amount: money,
    status: ExpenseStatus,
    submitted_at: isoDateTime.nullable(),
  })
  .strict();

/** One request as its modal shows it. Bank details are masked for a reader without `employee.bank`. */
const ExpenseRequest = ExpenseRow.extend({
  expense_category_id: uuid,
  project_id: uuid.nullable(),
  department_id: uuid.nullable(),
  department: z.string().nullable(),
  currency: z.literal("NGN"),
  lines: z.array(ExpenseLine),
  payee_name: z.string().nullable(),
  bank_name: z.string().nullable(),
  account_name: z.string().nullable(),
  account_number: z.string().nullable(),
  uses_profile_account: z.boolean(),
  /** The account name does not contain the payee's name, case and accents set aside: Name Differs for the approvers (guide §6.1 rule 8). */
  account_name_differs: z.boolean(),
  invoice: DocumentRef.nullable(),
  needed_on: isoDate.nullable(),
  requisition_id: uuid.nullable(),
  requisition_number: z.string().nullable(),
  workflow_instance_id: uuid.nullable(),
  budget_remaining: money.nullable(),
  /** What the request's department has left this year across every category, shown beside the line's (guide §6.6). */
  department_remaining: money.nullable(),
  /** Other requests by the same requester or to the same account for the same amount within 30 days (guide §6.8). */
  possible_duplicates: z.array(ExpenseDuplicateRef).max(5),
  /** Possible duplicates the reader may not open: counted, never shown (audit F8). */
  possible_duplicates_hidden: z.number().int().min(0),
  /** When its requester sent it despite a possible duplicate (Send Anyway; guide §6.8 rule 2), else null. */
  duplicate_confirmed_at: isoDateTime.nullable(),
  can_edit: z.boolean(),
  can_cancel: z.boolean(),
  approved_at: isoDateTime.nullable(),
  authorised_at: isoDateTime.nullable(),
  disbursed_at: isoDateTime.nullable(),
  rejected_at: isoDateTime.nullable(),
  cancelled_at: isoDateTime.nullable(),
  created_at: isoDateTime,
  /** Raised in the hub, or recorded from the workbook or by Payroll (From Workbook, From Payroll). */
  source: ExpenseSource,
  /** The reference a workbook row took (W0012-001), kept beside its EXP number. */
  workbook_ref: z.string().nullable(),
  /** The workbook's description as typed, before it was cleaned. */
  original_text: z.string().nullable(),
  payment_method: PaymentMethod.nullable(),
  note: z.string().nullable(),
}).strict();

const ExpenseListQuery = listQuery(
  {
    status: ExpenseStatus.optional(),
    expense_category_id: uuid.optional(),
    project_id: uuid.optional(),
    department_id: uuid.optional(),
    payee_type: PayeeType.optional(),
    over_budget: flag.optional(),
    /** In Flight on My Requests: sent and not yet paid, rejected or cancelled. */
    in_flight: flag.optional(),
    /** Disbursed This Year: paid on or after this Lagos day. */
    disbursed_from: isoDate.optional(),
    /** Approved This Month on Approvals: requests the reader approved at their stage on or after this Lagos day. */
    approved_by_me_from: isoDate.optional(),
    /** Recorded on Disbursements: true for what the expenses workbook or Payroll recorded, false for requests raised in the hub. */
    recorded: flag.optional(),
  },
  ["submitted_at", "amount", "number", "created_at"],
);
const ExpensePage = Paged(ExpenseRow);

/** A month as YYYY-MM, for a summary's period. */
const summaryMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "must be a month as YYYY-MM");

/**
 * The assistant's requests summary (docs/guides/praxis-ai.md §6.13, Finance and pay): the list's own
 * filters and audience (`mine` the reader's requests, `waiting_on_me` those at their stage, otherwise
 * the requests within their scope), a period on the day sent, and the grouping. The yes-or-no filters
 * are JSON booleans here, as the model writes them, not the list's query-string words. Figures, never a row.
 */
const ExpenseSummaryBy = z.enum(["category", "department", "project", "payee_type", "status", "month"]);
const ExpenseSummaryQuery = z
  .object({
    status: ExpenseStatus.optional(),
    expense_category_id: uuid.optional(),
    project_id: uuid.optional(),
    department_id: uuid.optional(),
    payee_type: PayeeType.optional(),
    over_budget: z.boolean().optional(),
    mine: z.boolean().optional(),
    waiting_on_me: z.boolean().optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    month: summaryMonth.optional(),
    by: ExpenseSummaryBy.default("category"),
  })
  .strict();

/**
 * GET /expenses/banks: the Bank field's suggestions on New Request. The common banks, then every
 * bank a request has named, most used first; a bank typed that is not there is kept as typed and
 * offered from then on. A bank is not a record: it is the text a request was saved with.
 */
const ExpenseBankListQuery = listQuery();
const ExpenseBank = z
  .object({
    bank_name: z.string(),
    uses: z.number().int().min(0),
  })
  .strict();
const ExpenseBankPage = Paged(ExpenseBank);

/** The four cards above ESS · My Requests. */
const ExpenseMineSummary = z
  .object({
    in_flight: z.number().int().min(0),
    disbursed_this_year: money,
    average_turnaround_days: z.number().nullable(),
    rejected: z.number().int().min(0),
  })
  .strict();

/** The four cards above Expenses · Approvals. */
const ExpenseApprovalsSummary = z
  .object({
    with_you: z.number().int().min(0),
    total_value: money,
    oldest_days: z.number().int().min(0).nullable(),
    approved_this_month: z.number().int().min(0),
  })
  .strict();

/**
 * GET /expenses/mine/budget-check: what New Request shows before it is sent (guide §6.6 rule 3).
 * The category picked, the department (the requester's own when left blank) and the lines' total
 * so far (none read as 0.00). A read: nothing is kept, and the request is never refused for it.
 */
const ExpenseBudgetCheckQuery = z
  .object({
    expense_category_id: uuid,
    department_id: blank(uuid),
    amount: blank(money),
  })
  .strict();

/**
 * The budget a request would count against if it were sent today, as the approvers will see it: the
 * category line's remaining (null with no line), the department's remaining for the year across every
 * line (null with no budget), and whether the amount is over the line (a flag, never a block).
 */
const ExpenseBudgetCheck = z
  .object({
    department_id: uuid.nullable(),
    budget_remaining: money.nullable(),
    department_remaining: money.nullable(),
    over_budget: z.boolean(),
  })
  .strict();

/* ------------------------------------------------------------------ *
 * Writing
 * ------------------------------------------------------------------ */

/**
 * One line of a request. A unit price below zero takes money off, as its invoice does: a discount, a
 * deposit or an amount already paid (TB, 13/11/2026); the request's total stays above zero, which
 * the service holds.
 */
const ExpenseLineInput = z
  .object({
    description: text(200),
    quantity: quantity.default("1"),
    unit_price: money,
  })
  .strict();

/**
 * A payee's account number: ten digits, never one digit repeated ("0000000000"), which no bank issues
 * (QA audit BG-018). The bank itself is not asked: a name enquiry needs a payment provider.
 */
const accountNumber = z
  .string()
  .regex(/^\d{10}$/, "Ten digits")
  .refine((v) => !/^(\d)\1{9}$/.test(v), "Not a real number");

/** The request's fields, shared by New Request and Edit. */
const ExpenseFields = z
  .object({
    purpose: text(200),
    expense_category_id: uuid,
    project_id: blank(uuid),
    department_id: blank(uuid),
    needed_on: blank(isoDate),
    lines: z.array(ExpenseLineInput).min(1, "Add a line").max(25),
    payee_type: PayeeType,
    uses_profile_account: z.boolean().default(false),
    payee_name: optionalText(150),
    bank_name: optionalText(100),
    account_name: optionalText(150),
    account_number: blank(accountNumber),
    invoice_document_id: blank(uuid),
  })
  .strict();

/** The payee's bank, as a request carries it. */
const PAYEE_FIELDS = ["payee_name", "bank_name", "account_name", "account_number"];

/**
 * What sending needs of the payee (docs/guides/expenses.md §6): a draft may leave the payee's bank blank,
 * a request sent may not, unless a staff payee uses their company account. Each missing field is marked,
 * so the form says so before Send Request rather than after (fault #5 of the 23/11 staging brief); the
 * service refuses the same as PAYEE_INCOMPLETE. Empty when the payee is complete.
 * @param {{payee_type?: string, uses_profile_account?: boolean|null} & Record<string, unknown>} v
 * @returns {Record<string, string[]>}
 */
function payeeProblems(v) {
  if (v.payee_type === "staff" && v.uses_profile_account) return {};
  const out = {};
  for (const k of PAYEE_FIELDS) if (!String(v[k] ?? "").trim()) out[k] = ["Required"];
  return out;
}

/**
 * Send Anyway (guide §6.8 rule 2): a request with a possible duplicate is refused, 409
 * EXPENSE_POSSIBLE_DUPLICATE naming the earlier requests, until it is sent again with this true.
 */
const confirmDuplicate = z.boolean().default(false);

/** New Request. `submit` sends it at once (Send Request); without it the request is a draft. */
const ExpenseCreate = ExpenseFields.extend({ submit: z.boolean().default(false), confirm_duplicate: confirmDuplicate }).strict();

/** Send Request and Send Again on a draft or sent-back request; `confirm_duplicate` is Send Anyway. */
const ExpenseSubmit = z.object({ confirm_duplicate: confirmDuplicate }).strict();

/** Edit, while a draft or sent back. Every field is sent again, as the form holds them all. */
const ExpenseUpdate = ExpenseFields;

/** Cancel Request, and an `expenses.finance` holder's Withdraw. */
const ExpenseCancel = z.object({ reason: optionalText(500) }).strict();

/*
 * Praxis AI's cards (docs/guides/praxis-ai.md §6.11, decision 33). A card carries flat fields, so
 * New Request's card holds its first line beside the request and Add Line adds the rest, one line
 * a press, as a scorecard's lines are carried; Save Request names the request and carries only
 * what changes. The invoice is a file and stays on the form.
 */

/** New Request's card: the form's fields, its first line flat, and Send Request (on by default). */
const ExpenseRequestAdd = ExpenseFields.omit({ lines: true, invoice_document_id: true })
  .extend({
    description: text(200),
    quantity: quantity.default("1"),
    unit_price: money,
    submit: z.boolean().default(true),
    confirm_duplicate: confirmDuplicate,
  })
  .strict();

/** Save Request's card: a draft or sent-back request of the person's own, and what changes on it. */
const ExpenseChange = ExpenseFields.omit({ lines: true, invoice_document_id: true })
  .partial()
  .extend({ expense_request_id: uuid })
  .strict();

/** Add Line's card: one more line on a draft or sent-back request of the person's own. */
const ExpenseLineAdd = z
  .object({
    expense_request_id: uuid,
    description: text(200),
    quantity: quantity.default("1"),
    unit_price: money,
  })
  .strict();

/** Send Request's card: a draft or sent-back request of the person's own, sent as the modal's Send Request sends it. */
const ExpenseSend = z.object({ expense_request_id: uuid, confirm_duplicate: confirmDuplicate }).strict();

/**
 * New Request's card from an invoice attached on Praxis AI (praxis-ai.md §6.18, decision 45): the
 * request's fields with every line (a discount and a payment already made as negative lines, so the
 * request totals the balance due) and the invoice it was read from; sent at once unless the person
 * keeps a draft.
 */
const ExpenseRequestFromInvoice = ExpenseFields.extend({
  invoice_document_id: uuid,
  submit: z.boolean().default(true),
  confirm_duplicate: confirmDuplicate,
}).strict();

/* ------------------------------------------------------------------ *
 * The expenses workbook (guide §6.9)
 * ------------------------------------------------------------------ */

/** A workbook row's reference: an EXP number from the hub, or the reference its download gave it. */
const workbookRef = z.string().trim().max(40).regex(/^[A-Za-z0-9-]+$/, "Not a reference");

/**
 * One row of the Expenses Workbook importer (expenses.import.js): a paid expense, as the workbook and
 * MyCity's own expenditure sheet hold it, once cleaned. Department, Category and Project are names as
 * the file writes them, matched (or mapped on Map Values) by the importer; `row_key` is the row's
 * fingerprint, made by the importer for a row with no Ref.
 */
const ExpenseImportRow = z
  .object({
    ref: workbookRef.optional(),
    row_key: optionalText(400),
    paid_on: isoDate,
    payee_name: text(150),
    payee_type: PayeeType.optional(),
    department: optionalText(120),
    category: text(500),
    purpose: text(200),
    amount: money.refine((v) => Number(v) > 0, "Amount above zero"),
    payment_method: PaymentMethod.optional(),
    project: optionalText(150),
    note: optionalText(500),
    original_text: optionalText(2000),
    items: optionalText(2000),
    /** What the import noticed on the row ("Date read as 4 December 2025"), shown as notes, never kept. */
    checks: optionalText(1000),
  })
  .strict();

/** Suggest Categories on the import's Map Values: the descriptions the keyword rules could not place. */
const ExpenseWorkbookCategoryHint = z
  .object({ values: z.array(text(500)).min(1).max(25) })
  .strict();

/** A model's pick for each description, by its place in the list; never kept. */
const ExpenseWorkbookCategoryPick = z
  .object({
    picks: z.array(z.object({ index: z.number().int().min(0).max(24), category: z.string().nullable() }).strict()).max(25),
  })
  .strict();

/** Suggest Categories' answer: a category offered on a request for each description, or none. */
const ExpenseWorkbookCategorySuggestions = z
  .object({
    available: z.boolean(),
    reason: z.enum(["off", "limit", "error"]).nullable(),
    suggestions: z.array(
      z
        .object({
          value: z.string(),
          /** The category's id, or "reserved:salaries" for Salaries before it is first used (Map Values' own value). */
          expense_category_id: z.string().max(60).nullable(),
          category: z.string().nullable(),
        })
        .strict(),
    ),
  })
  .strict();

const TABLES = {
  ExpenseImportRow: {
    table: null,
    reason: "one row of the expenses workbook as the importer reads it; recorded as a paid expense_request through expenses.service",
  },
  ExpenseWorkbookCategoryHint: { table: null, reason: "the descriptions Suggest Categories reads; never kept" },
  ExpenseWorkbookCategoryPick: { table: null, reason: "a model's pick of categories, never kept" },
  ExpenseWorkbookCategorySuggestions: { table: null, reason: "Suggest Categories' answer for Map Values, never kept" },
  ExpenseBankListQuery: { table: null, reason: "list controls for the banks New Request suggests" },
  ExpenseBank: { table: null, reason: "a bank New Request suggests: a common bank, or one a request named, and how many name it" },
  ExpenseBankPage: { table: null, reason: "a page of the banks New Request suggests" },
  ExpenseBudgetCheckQuery: { table: null, reason: "the category, department and total New Request asks the budget check about" },
  ExpenseBudgetCheck: { table: null, reason: "the budget line's and the department's remaining before a request is sent; never kept" },
  ExpenseLine: { table: "expense_request_line" },
  ExpenseRow: {
    table: "expense_request",
    virtual: {
      waiting_on: "the waiting stage's name, from workflow_instance",
      category: "expense_category.name",
      project: "project.name",
      requester: "the person, from employee and department",
    },
  },
  ExpenseRequest: {
    table: "expense_request",
    virtual: {
      waiting_on: "the waiting stage's name, from workflow_instance",
      category: "expense_category.name",
      project: "project.name",
      requester: "the person, from employee and department",
      department: "department.name",
      lines: "expense_request_line rows",
      invoice: "the document behind invoice_document_id",
      requisition_number: "requisition.number",
      budget_remaining: "the budget line's allocation less committed and spent",
      department_remaining: "the department's budget for the year, every line's allocation less committed and spent",
      account_name_differs: "the account name does not contain the payee name, case and accents set aside",
      possible_duplicates: "other expense_request rows by the same requester or to the same account for the same amount within 30 days",
      possible_duplicates_hidden: "how many of those the reader may not open",
      can_edit: "draft or sent back, and the reader is its requester",
      can_cancel: "the reader may cancel or withdraw it now",
    },
  },
  ExpenseListQuery: { table: null, reason: "list controls for the requests" },
  ExpenseSummaryQuery: { table: null, reason: "the filters, audience, period and grouping of the assistant's requests summary; figures, never a row" },
  ExpenseDuplicateRef: { table: "expense_request" },
  ExpenseHistoryEntry: { table: null, reason: "an audit_ledger entry about a request, its requisition or its disbursement" },
  ExpenseHistoryPage: { table: null, reason: "a page of a request's history" },
  ExpenseInvoiceReading: { table: null, reason: "the staged invoice Read Invoice reads" },
  ExpenseInvoiceRead: { table: null, reason: "a model's reading of an invoice, never kept" },
  ExpenseInvoiceSuggestion: { table: null, reason: "Read Invoice's suggestion for the form, never kept" },
  ExpenseCategoryHint: { table: null, reason: "the form's words Suggest Category reads" },
  ExpenseCategoryPick: { table: null, reason: "a model's pick of a category, never kept" },
  ExpenseCategorySuggestion: { table: null, reason: "Suggest Category's answer for the form, never kept" },
  ExpenseDuplicateJudgement: { table: null, reason: "a model's judgement of a duplicate, never kept" },
  ExpenseDuplicateCheck: { table: null, reason: "Check Duplicate's answer on the modal, never kept" },
  ExpensePage: { table: null, reason: "a page of requests" },
  ExpenseMineSummary: { table: null, reason: "figures over the caller's requests" },
  ExpenseApprovalsSummary: { table: null, reason: "figures over the requests waiting on the caller" },
  ExpenseLineInput: { table: "expense_request_line" },
  ExpenseFields: { table: "expense_request", virtual: { lines: "written to expense_request_line" } },
  ExpenseCreate: {
    table: "expense_request",
    virtual: { lines: "written to expense_request_line", submit: "sends it at once", confirm_duplicate: "Send Anyway: sets duplicate_confirmed_at when a possible duplicate is found" },
  },
  ExpenseSubmit: { table: null, reason: "Send Request's press; Send Anyway sets duplicate_confirmed_at" },
  ExpenseUpdate: { table: "expense_request", virtual: { lines: "written to expense_request_line" } },
  ExpenseCancel: { table: null, reason: "a reason for the history, not a column" },
  ExpenseRequestAdd: {
    table: "expense_request",
    virtual: {
      description: "the first line, written to expense_request_line",
      quantity: "the first line, written to expense_request_line",
      unit_price: "the first line, written to expense_request_line",
      submit: "sends it at once",
      confirm_duplicate: "Send Anyway: sets duplicate_confirmed_at when a possible duplicate is found",
    },
  },
  ExpenseChange: { table: "expense_request" },
  ExpenseLineAdd: { table: "expense_request_line" },
  ExpenseSend: { table: "expense_request", virtual: { confirm_duplicate: "Send Anyway: sets duplicate_confirmed_at when a possible duplicate is found" } },
  ExpenseRequestFromInvoice: {
    table: "expense_request",
    virtual: { lines: "written to expense_request_line", submit: "sends it at once", confirm_duplicate: "Send Anyway: sets duplicate_confirmed_at when a possible duplicate is found" },
  },
};

/* ------------------------------------------------------------------ *
 * AI features (guide §9; jobs chosen by AJ, handoff decision 14). Each answer is a suggestion the
 * person accepts on the form or reads on the modal; nothing is kept from it.
 * ------------------------------------------------------------------ */

/**
 * One line of a request's history on its modal (guide §3 step 8): an event about the request, or
 * one about its requisition or its disbursement that names it (the CEO's removal, audit F3).
 */
const ExpenseHistoryEntry = z
  .object({
    at: isoDateTime,
    action: z.string(),
    label: z.string(),
    by: z.string().nullable(),
    reason: z.string().nullable(),
  })
  .strict();
const ExpenseHistoryPage = Paged(ExpenseHistoryEntry);

/** Read Invoice: the invoice staged for New Request, by its document id. */
const ExpenseInvoiceReading = z.object({ document_id: uuid }).strict();

/**
 * What the model reads off an invoice (Image Reading): never kept, a suggestion for the form, and
 * for Praxis AI's card from an attached invoice (praxis-ai.md §6.18). A line's unit price is
 * negative for a discount; the totals and the payee's bank are as the invoice prints them, and the
 * server counts the lines again through shared/money.
 */
const ExpenseInvoiceRead = z
  .object({
    payee_name: z.string().max(150).nullable(),
    category: z.string().max(80).nullable(),
    lines: z
      .array(
        z
          .object({
            description: z.string().min(1).max(200),
            quantity: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),
            unit_price: money,
          })
          .strict(),
      )
      .max(40),
    /** What the invoice is for, in a few words ("Website ticket payments"). */
    subject: z.string().max(150).nullable(),
    invoice_number: z.string().max(60).nullable(),
    issued_on: isoDate.nullable(),
    /** The currency's code as printed (NGN, USD), or null when it shows only ₦ or none. */
    currency: z.string().max(10).nullable(),
    total: money.nullable(),
    paid_to_date: money.nullable(),
    balance_due: money.nullable(),
    bank_name: z.string().max(100).nullable(),
    account_name: z.string().max(150).nullable(),
    account_number: z.string().max(30).nullable(),
  })
  .strict();

/** Read Invoice's answer: what the form may take, or why there is none. */
const ExpenseInvoiceSuggestion = z
  .object({
    available: z.boolean(),
    reason: z.enum(["off", "limit", "unreadable"]).nullable(),
    payee_name: z.string().nullable(),
    expense_category_id: uuid.nullable(),
    category: z.string().nullable(),
    lines: z.array(ExpenseLineInput),
    amount: money.nullable(),
    /** What the invoice asks to be paid now (its balance due, else its total), as read; the form warns when the lines add up to something else. */
    amount_due: money.nullable(),
    /** The payee's bank as the invoice prints it; an account number only when it is ten digits. */
    bank_name: z.string().nullable(),
    account_name: z.string().nullable(),
    account_number: z.string().nullable(),
    ai_run_id: uuid.nullable(),
  })
  .strict();

/** Suggest Category: the form's purpose and lines as they stand. */
const ExpenseCategoryHint = z
  .object({
    purpose: text(200),
    lines: z.array(z.object({ description: text(200) }).strict()).max(25).default([]),
  })
  .strict();

/** What the model picks (Default): one of the offered categories by name, or none. */
const ExpenseCategoryPick = z.object({ category: z.string().max(80).nullable() }).strict();

const ExpenseCategorySuggestion = z
  .object({
    available: z.boolean(),
    reason: z.enum(["off", "limit"]).nullable(),
    expense_category_id: uuid.nullable(),
    category: z.string().nullable(),
    ai_run_id: uuid.nullable(),
  })
  .strict();

/** What the model judges (Default): which earlier request this one repeats, if any, and why. */
const ExpenseDuplicateJudgement = z
  .object({
    duplicate_of: z.string().max(20).nullable(),
    reason: z.string().min(1).max(300),
  })
  .strict();

/** Check Duplicate's answer on the request's modal. */
const ExpenseDuplicateCheck = z
  .object({
    available: z.boolean(),
    reason: z.enum(["off", "limit", "none"]).nullable(),
    duplicate: ExpenseDuplicateRef.nullable(),
    explanation: z.string().nullable(),
    ai_run_id: uuid.nullable(),
  })
  .strict();

module.exports = {
  TABLES,
  ExpenseStatus,
  PayeeType,
  ExpenseSource,
  PaymentMethod,
  ExpenseImportRow,
  ExpenseWorkbookCategoryHint,
  ExpenseWorkbookCategoryPick,
  ExpenseWorkbookCategorySuggestions,
  ExpenseLine,
  ExpenseRow,
  ExpenseRequest,
  ExpenseListQuery,
  ExpenseSummaryBy,
  ExpenseSummaryQuery,
  ExpensePage,
  ExpenseBankListQuery,
  ExpenseBank,
  ExpenseBankPage,
  ExpenseBudgetCheckQuery,
  ExpenseBudgetCheck,
  ExpenseMineSummary,
  ExpenseApprovalsSummary,
  ExpenseLineInput,
  ExpenseFields,
  payeeProblems,
  ExpenseCreate,
  ExpenseUpdate,
  ExpenseSubmit,
  ExpenseCancel,
  ExpenseRequestAdd,
  ExpenseChange,
  ExpenseLineAdd,
  ExpenseSend,
  ExpenseRequestFromInvoice,
  ExpenseDuplicateRef,
  ExpenseHistoryEntry,
  ExpenseHistoryPage,
  ExpenseInvoiceReading,
  ExpenseInvoiceRead,
  ExpenseInvoiceSuggestion,
  ExpenseCategoryHint,
  ExpenseCategoryPick,
  ExpenseCategorySuggestion,
  ExpenseDuplicateJudgement,
  ExpenseDuplicateCheck,
};
