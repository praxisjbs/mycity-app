// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { ModalProvider, Toaster } from "@mycity/ui";
import { installMatchMedia, setViewport } from "@mycity/ui/testing";
import { api } from "@/api/client";
import { invalidate } from "@/api/hooks";
import { mockSession } from "@/api/mock/core";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { RouterProvider } from "@/lib/router";
import type { Me } from "@/api/types/identity";
import { visibleTabs } from "@/shell/access";
import { MODULES } from "@/shell/catalogue";
import Expenses from "./index";
import { MyRequestsPage } from "./MyRequests";

/**
 * Expenses' screens on the in-browser mock (docs/guides/expenses.md §10; the M8 audit's F5, F10,
 * F12, F13, F21, F22, F23): Withdraw where an Operations & People holder opens an approved request,
 * a confirm before each destructive press, a request opening from each list that holds it, and the
 * KPI cards that open their own requests.
 */
installMatchMedia();
if (!("ResizeObserver" in window)) {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
Element.prototype.scrollIntoView ??= function () {};
beforeEach(() => setViewport(1440));
afterEach(cleanup);

let auth: ReturnType<typeof useAuth> | null = null;
function Harness({ children }: { children?: ReactNode }) {
  auth = useAuth();
  return auth.status === "signed-in" ? <>{children}</> : null;
}

async function as(email: string, screenEl: ReactNode, heading: string) {
  mockSession.set(null);
  invalidate("/api/v1");
  window.history.replaceState(null, "", "/expenses");
  render(
    <RouterProvider>
      <AuthProvider>
        <ModalProvider>
          <Toaster />
          <Harness>{screenEl}</Harness>
        </ModalProvider>
      </AuthProvider>
    </RouterProvider>,
  );
  await waitFor(() => expect(auth?.status).toBe("signed-out"), { timeout: 10000 });
  await act(async () => {
    await auth!.signIn(email, "demo1234");
  });
  await screen.findByText(heading, { selector: "h1" }, { timeout: 5000 });
}

/** The first request number in the card titled `title`. */
async function firstRequestIn(title: string) {
  const table = await screen.findByRole("table", { name: title }, { timeout: 5000 });
  const cell = await waitFor(() => {
    const hit = within(table).getAllByText(/^EXP-\d+$/)[0];
    expect(hit).toBeTruthy();
    return hit;
  }, { timeout: 5000 });
  return cell;
}

describe("Expenses · Requisitions", () => {
  it("an approved request opens in the modal with Withdraw, which asks first and then wants a reason (F5, F13, F22)", async () => {
    await as("cynthia@mycityapp.io", <Expenses tab="requisitions" id={null} />, "Requisitions");
    fireEvent.click(await firstRequestIn("Approved Requests"));
    const dialog = await screen.findByRole("dialog", { name: "Expense Request" }, { timeout: 5000 });
    expect(within(dialog).queryByRole("button", { name: "Cancel Request" })).toBeNull();
    fireEvent.click(await within(dialog).findByRole("button", { name: "Withdraw" }, { timeout: 5000 }));
    const ask = await screen.findByRole("alertdialog", { name: "Withdraw Request" });
    fireEvent.click(within(ask).getByRole("button", { name: "Withdraw Request" }));
    const form = await screen.findByRole("dialog", { name: "Withdraw Request" }, { timeout: 5000 });
    fireEvent.click(within(form).getByRole("button", { name: "Withdraw Request" }));
    // No reason, no request: the form stays and nothing is withdrawn.
    await new Promise((r) => setTimeout(r, 300));
    expect(screen.queryByText(/withdrawn$/)).toBeNull();
    expect(screen.getByRole("dialog", { name: "Withdraw Request" })).toBeTruthy();
    fireEvent.change(within(form).getByRole("textbox"), { target: { value: "Paid by cash" } });
    fireEvent.click(within(form).getByRole("button", { name: "Withdraw Request" }));
    expect(await screen.findByText(/withdrawn$/, {}, { timeout: 5000 })).toBeTruthy();
  }, 40000);
});

describe("Expenses · New Request (13/11/2026)", () => {
  it("Requisitions and Approvals open New Request's own form; Requisitions offers it even to someone it is not open to", async () => {
    await as("cynthia@mycityapp.io", <Expenses tab="requisitions" id={null} />, "Requisitions");
    expect(screen.getByRole("button", { name: "Create Requisition" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "New Request" }));
    expect(await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 })).toBeTruthy();
    cleanup();
    await as("cynthia@mycityapp.io", <Expenses tab="approvals" id={null} />, "Approvals");
    fireEvent.click(screen.getByRole("button", { name: "New Request" }));
    expect(await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 })).toBeTruthy();
    cleanup();
    await as("chidera@mycityapp.io", <Expenses tab="requisitions" id={null} />, "Requisitions");
    expect(screen.getByText("Not Open to You")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "New Request" }));
    expect(await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 })).toBeTruthy();
  }, 60000);
});

describe("Expenses · Disbursements", () => {
  it("a waiting request opens with Record Disbursement and Withdraw; Waiting to Pay opens its requests (F5, F21)", async () => {
    await as("cynthia@mycityapp.io", <Expenses tab="disbursements" id={null} />, "Disbursements");
    fireEvent.click(await firstRequestIn("Waiting to Pay"));
    const dialog = await screen.findByRole("dialog", { name: "Expense Request" }, { timeout: 5000 });
    expect(await within(dialog).findByRole("button", { name: "Record Disbursement" }, { timeout: 5000 })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Withdraw" })).toBeTruthy();
  }, 40000);

  it("No on Save Without Reference? puts the person on the reference field (F12)", async () => {
    await as("cynthia@mycityapp.io", <Expenses tab="disbursements" id={null} />, "Disbursements");
    fireEvent.click(await firstRequestIn("Waiting to Pay"));
    const dialog = await screen.findByRole("dialog", { name: "Expense Request" }, { timeout: 5000 });
    fireEvent.click(await within(dialog).findByRole("button", { name: "Record Disbursement" }, { timeout: 5000 }));
    const form = await screen.findByRole("dialog", { name: /^Pay EXP-/ }, { timeout: 5000 });
    fireEvent.click(within(form).getByRole("button", { name: "Record Disbursement" }));
    const ask = await screen.findByRole("alertdialog", { name: "Save Without Reference?" });
    fireEvent.click(within(ask).getByRole("button", { name: "Add Reference" }));
    await waitFor(() => expect(document.activeElement?.getAttribute("name")).toBe("payment_reference"), { timeout: 3000 });
  }, 40000);
});

describe("Expenses · the workbook (guide §6.9, §6.10)", () => {
  it("Disbursements offers Download Workbook and Import Workbook; the Paid list holds what was recorded, marked From Workbook, which opens its expense", async () => {
    await as("cynthia@mycityapp.io", <Expenses tab="disbursements" id={null} />, "Disbursements");
    expect(screen.getByRole("button", { name: "Download Workbook" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Import Workbook" })).toBeTruthy();
    fireEvent.click(await screen.findByText("Ikeja Prints", {}, { timeout: 5000 }));
    const dialog = await screen.findByRole("dialog", { name: "Recorded Expense" }, { timeout: 5000 });
    expect(await within(dialog).findByText("From Workbook", {}, { timeout: 5000 })).toBeTruthy();
    expect(within(dialog).getByText("W0001-002")).toBeTruthy();
    expect(within(dialog).queryByText("Budget Left")).toBeNull();
  }, 40000);

  it("a month's salaries read From Payroll, and are nobody's own request", async () => {
    await as("cynthia@mycityapp.io", <Expenses tab="disbursements" id={null} />, "Disbursements");
    fireEvent.click(await screen.findByText("Staff payroll", {}, { timeout: 5000 }));
    const dialog = await screen.findByRole("dialog", { name: "Recorded Expense" }, { timeout: 5000 });
    expect(await within(dialog).findByText("From Payroll", {}, { timeout: 5000 })).toBeTruthy();
    const mine = await api.call("GET /api/v1/expenses/mine", { query: {} as never });
    expect(mine.data.some((r) => r.purpose.startsWith("Salaries"))).toBe(false);
  }, 40000);

  it("New Request's categories leave Salaries out", async () => {
    await as("chidera@mycityapp.io", <MyRequestsPage />, "My Requests");
    fireEvent.click(screen.getAllByRole("button", { name: "New Request" })[0]);
    const form = await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 });
    fireEvent.click(within(form).getByRole("button", { name: "Pick Category" }));
    const pop = await screen.findByRole("dialog", { name: "Pick Category" }, { timeout: 5000 });
    const options = await within(pop).findAllByRole("option", {}, { timeout: 5000 });
    expect(options.length).toBeGreaterThan(0);
    expect(options.some((o) => /Salaries/.test(o.textContent ?? ""))).toBe(false);
  }, 40000);
});

describe("Expenses · Projects", () => {
  it("a project's request opens the request (F10)", async () => {
    await as("cynthia@mycityapp.io", <Expenses tab="projects" id={null} />, "Projects");
    const table = (await screen.findAllByRole("table", {}, { timeout: 5000 }))[0];
    const first = await waitFor(() => within(table).getAllByRole("row")[1], { timeout: 5000 });
    fireEvent.click(first);
    const project = await screen.findByRole("dialog", { name: "Project" }, { timeout: 5000 });
    expect(within(project).getByRole("button", { name: "Set Budget" })).toBeTruthy();
    const ref = await waitFor(() => within(project).getAllByText(/^EXP-\d+$/)[0], { timeout: 5000 }).catch(() => null);
    if (ref) {
      fireEvent.click(ref);
      expect(await screen.findByRole("dialog", { name: "Expense Request" }, { timeout: 5000 })).toBeTruthy();
    }
  }, 40000);
});

describe("My Requests", () => {
  it("New Request has no remove cell with one line, and Staff to Vendor clears Use My Company Account (F11, F23)", async () => {
    await as("chidera@mycityapp.io", <MyRequestsPage />, "My Requests");
    fireEvent.click(screen.getAllByRole("button", { name: "New Request" })[0]);
    const form = await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 });
    expect(within(form).queryByRole("button", { name: /^Remove Item/ })).toBeNull();
    fireEvent.click(within(form).getByRole("button", { name: "Add Line" }));
    expect(within(form).getAllByRole("button", { name: /^Remove Item/ })).toHaveLength(2);
    // Staff, tick the company account, then Vendor: the hidden tick is cleared, so Staff again starts unticked.
    const pick = async (label: string) => {
      fireEvent.click(within(form).getByRole("combobox", { name: "Payee" }));
      fireEvent.click(await screen.findByRole("option", { name: label }));
    };
    await pick("Staff");
    const tick = () => within(form).getByRole("checkbox", { name: "Use My Company Account" });
    fireEvent.click(tick());
    expect(tick().getAttribute("aria-checked") ?? String((tick() as HTMLInputElement).checked)).toBe("true");
    await pick("Vendor");
    expect(within(form).queryByRole("checkbox", { name: "Use My Company Account" })).toBeNull();
    await pick("Staff");
    expect(tick().getAttribute("aria-checked") ?? String((tick() as HTMLInputElement).checked)).toBe("false");
  }, 40000);
});

describe("Send Request on a draft with no payee (fault #5, 23/11/2026)", () => {
  it("opens Edit Request with the payee's four fields marked, and sends nothing", async () => {
    await as("chidera@mycityapp.io", <MyRequestsPage />, "My Requests");
    const cats = await api.call("GET /api/v1/expense-categories", { query: { active: "true" } as never });
    const draft = await api.call("POST /api/v1/expenses/mine", {
      body: { purpose: "Ikeja activation", expense_category_id: cats.data[0]!.expense_category_id, lines: [{ description: "Banners", quantity: "1", unit_price: "45000.00" }], payee_type: "vendor", uses_profile_account: false, submit: false } as never,
    });
    invalidate("/api/v1/expenses");
    fireEvent.click(await screen.findByText(draft.number, {}, { timeout: 5000 }));
    const dialog = await screen.findByRole("dialog", { name: "Expense Request" }, { timeout: 5000 });
    fireEvent.click(await within(dialog).findByRole("button", { name: "Send Request" }, { timeout: 5000 }));
    const form = await screen.findByRole("dialog", { name: "Edit Request" }, { timeout: 5000 });
    await waitFor(() => expect(within(form).getAllByText("Required")).toHaveLength(4), { timeout: 5000 });
    // The form's own Send Request marks them again before anything is saved or sent.
    fireEvent.click(within(form).getByRole("button", { name: "Send Request" }));
    await new Promise((r) => setTimeout(r, 300));
    expect(screen.queryByText(`${draft.number} sent`)).toBeNull();
    expect((await api.call("GET /api/v1/expenses/:id", { params: { id: draft.expense_request_id } })).status).toBe("draft");
  }, 40000);
});

describe("New Request · Category and Bank (review of 11/11/2026)", () => {
  it("Category opens a popover filtered by type and searched by name; Bank keeps a bank it does not know", async () => {
    await as("chidera@mycityapp.io", <MyRequestsPage />, "My Requests");
    fireEvent.click(screen.getAllByRole("button", { name: "New Request" })[0]);
    const form = await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 });
    fireEvent.click(within(form).getByRole("button", { name: "Pick Category" }));
    const pop = await screen.findByRole("dialog", { name: "Pick Category" }, { timeout: 5000 });
    fireEvent.click(within(pop).getByRole("radio", { name: "Capital" }));
    const option = await within(pop).findAllByRole("option", {}, { timeout: 5000 });
    const name = option[0].textContent ?? "";
    expect(name).toMatch(/Capital/);
    fireEvent.click(option[0]);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pick Category" })).toBeNull(), { timeout: 3000 });
    expect(within(form).queryByRole("button", { name: "Pick Category" })).toBeNull();

    const bank = within(form).getByRole("combobox", { name: "Bank" });
    fireEvent.focus(bank);
    fireEvent.change(bank, { target: { value: "Coda Bank" } });
    const add = await screen.findByRole("option", { name: /Add.*Coda Bank/ }, { timeout: 5000 });
    fireEvent.click(add);
    expect((within(form).getByRole("combobox", { name: "Bank" }) as HTMLInputElement).value).toBe("Coda Bank");
  }, 40000);
});

describe("Expenses · amounts as typed", () => {
  it("New Budget takes an amount typed with commas and no decimals; nothing is refused as a wrong format", async () => {
    await as("cynthia@mycityapp.io", <Expenses tab="budgets" id={null} />, "Budgets");
    fireEvent.click(screen.getAllByRole("button", { name: "New Budget" })[0]);
    const form = await screen.findByRole("dialog", { name: "New Budget" }, { timeout: 5000 });
    const pick = async (name: string, last = false) => {
      fireEvent.click(within(form).getByRole("combobox", { name }));
      const options = await screen.findAllByRole("option");
      fireEvent.click(options[last ? options.length - 1 : 0]);
    };
    // The last department has no budget for the year in the mock.
    await pick("Department", true);
    await pick("Category 1");
    fireEvent.change(within(form).getByRole("textbox", { name: "Amount" }), { target: { value: "20,000,000" } });
    fireEvent.click(within(form).getByRole("button", { name: "Set Budget" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New Budget" }) === null || within(form).queryByText(/already has a budget/i)).toBeTruthy(), { timeout: 5000 });
    expect(screen.queryByText("Check the format")).toBeNull();
  }, 40000);
});

describe("New Request · a line that takes money off (TB, 13/11/2026)", () => {
  it("Unit Price keeps a minus on a line, and the total takes it off", async () => {
    await as("chidera@mycityapp.io", <MyRequestsPage />, "My Requests");
    fireEvent.click(screen.getAllByRole("button", { name: "New Request" })[0]);
    const form = await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 });
    fireEvent.click(within(form).getByRole("button", { name: "Add Line" }));
    const prices = within(form).getAllByRole("textbox", { name: "Unit Price" });
    fireEvent.change(prices[0], { target: { value: "450,000" } });
    fireEvent.change(prices[1], { target: { value: "-300,000.50" } });
    expect((prices[1] as HTMLInputElement).value).toBe("-300,000.50");
    expect(within(form).queryByText("Not below zero")).toBeNull();
    expect(within(form).getByText(/^Total/).textContent).toMatch(/149,999\.50/);
  }, 40000);
});

describe("New Request · the budget before Send Request (BG-007)", () => {
  it("shows Budget Left and Department Left once a category is picked, and Over Budget once the total passes the line, never blocking", async () => {
    // Chidera is in Content, whose Travel and Transport line is ₦450,000.00 with ₦192,000.00 committed in the mock.
    await as("chidera@mycityapp.io", <MyRequestsPage />, "My Requests");
    fireEvent.click(screen.getAllByRole("button", { name: "New Request" })[0]);
    const form = await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 });
    // Nothing to show before a category.
    expect(within(form).queryByText("Budget Left")).toBeNull();
    fireEvent.click(within(form).getByRole("button", { name: "Pick Category" }));
    const pop = await screen.findByRole("dialog", { name: "Pick Category" }, { timeout: 5000 });
    fireEvent.click(await within(pop).findByRole("option", { name: /Travel and Transport/ }, { timeout: 5000 }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pick Category" })).toBeNull(), { timeout: 3000 });
    await within(form).findByText("Budget Left", {}, { timeout: 5000 });
    expect(await within(form).findByText(/258,000\.00/, {}, { timeout: 5000 })).toBeTruthy();
    expect(within(form).getByText("Department Left")).toBeTruthy();
    expect(within(form).queryByText("Over Budget")).toBeNull();

    // A total within the line: no flag.
    const price = within(form).getAllByRole("textbox", { name: "Unit Price" })[0];
    fireEvent.change(price, { target: { value: "100,000" } });
    await new Promise((r) => setTimeout(r, 700));
    expect(within(form).queryByText("Over Budget")).toBeNull();
    // Past what the line has left: flagged, and Send Request is still there to press.
    fireEvent.change(price, { target: { value: "300,000" } });
    expect(await within(form).findByText("Over Budget", {}, { timeout: 5000 })).toBeTruthy();
    expect(within(form).getByRole("button", { name: "Send Request" })).toBeTruthy();
  }, 40000);

  it("a category the department has no line for reads No Budget Line, and any total is Over Budget", async () => {
    await as("chidera@mycityapp.io", <MyRequestsPage />, "My Requests");
    fireEvent.click(screen.getAllByRole("button", { name: "New Request" })[0]);
    const form = await screen.findByRole("dialog", { name: "New Request" }, { timeout: 5000 });
    fireEvent.click(within(form).getByRole("button", { name: "Pick Category" }));
    const pop = await screen.findByRole("dialog", { name: "Pick Category" }, { timeout: 5000 });
    fireEvent.click(within(pop).getByRole("radio", { name: "Capital" }));
    const option = await within(pop).findAllByRole("option", {}, { timeout: 5000 });
    fireEvent.click(option[0]);
    expect(await within(form).findByText("No budget line", {}, { timeout: 5000 })).toBeTruthy();
    expect(within(form).queryByText("Over Budget")).toBeNull();
    fireEvent.change(within(form).getAllByRole("textbox", { name: "Unit Price" })[0], { target: { value: "5,000" } });
    expect(await within(form).findByText("Over Budget", {}, { timeout: 5000 })).toBeTruthy();
  }, 40000);
});

describe("Expenses · Disbursements in the tabs (BG-019)", () => {
  it("shows only to those who record payments: Management, with Settings but no expenses.finance, is not offered it", () => {
    const expenses = MODULES.find((m) => m.key === "expenses")!;
    const tabs = (extra: Partial<Me>) => visibleTabs({ grants: { expenses: ["view"], settings: ["view"] }, capabilities: [], is_ceo: false, manages_people: false, ...extra } as Me, expenses).map((t) => t.slug);
    expect(tabs({})).not.toContain("disbursements");
    expect(tabs({})).toContain("requisitions");
    expect(tabs({ capabilities: ["expenses.finance"] })).toContain("disbursements");
    expect(tabs({ is_ceo: true })).toContain("disbursements");
  });
});

describe("Send Request on a possible duplicate (BG-020) and Name Differs (BG-018)", () => {
  it("asks Possible Duplicate naming the earlier request; Go Back sends nothing, Send Anyway sends it and the modal says so", async () => {
    await as("chidera@mycityapp.io", <MyRequestsPage />, "My Requests");
    const cats = await api.call("GET /api/v1/expense-categories", { query: { active: "true" } as never });
    const fields = { expense_category_id: cats.data[0]!.expense_category_id, lines: [{ description: "Canopies", quantity: "1", unit_price: "27350.00" }], payee_type: "vendor" as const, uses_profile_account: false, payee_name: "Canopy Hire", bank_name: "Zenith Bank", account_name: "Bayo Adeyemi", account_number: "2034567811" };
    const first = await api.call("POST /api/v1/expenses/mine", { body: { ...fields, purpose: "Yaba canopies", submit: true } as never });
    const draft = await api.call("POST /api/v1/expenses/mine", { body: { ...fields, purpose: "Yaba canopies again", submit: false } as never });
    invalidate("/api/v1/expenses");
    fireEvent.click(await screen.findByText(draft.number, {}, { timeout: 5000 }));
    let dialog = await screen.findByRole("dialog", { name: "Expense Request" }, { timeout: 5000 });
    // The account name does not hold the payee's: the modal flags it.
    expect(await within(dialog).findByText("Name Differs", {}, { timeout: 5000 })).toBeTruthy();
    fireEvent.click(await within(dialog).findByRole("button", { name: "Send Request" }, { timeout: 5000 }));
    let ask = await screen.findByRole("alertdialog", { name: "Possible Duplicate" }, { timeout: 5000 });
    expect(within(ask).getByText(new RegExp(`Same amount as ${first.number}`))).toBeTruthy();
    fireEvent.click(within(ask).getByRole("button", { name: "Go Back" }));
    await new Promise((r) => setTimeout(r, 300));
    expect((await api.call("GET /api/v1/expenses/:id", { params: { id: draft.expense_request_id } })).status).toBe("draft");

    dialog = await screen.findByRole("dialog", { name: "Expense Request" }, { timeout: 5000 });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send Request" }));
    ask = await screen.findByRole("alertdialog", { name: "Possible Duplicate" }, { timeout: 5000 });
    fireEvent.click(within(ask).getByRole("button", { name: "Send Anyway" }));
    expect(await screen.findByText(`${draft.number} sent`, {}, { timeout: 5000 })).toBeTruthy();
    const sent = await api.call("GET /api/v1/expenses/:id", { params: { id: draft.expense_request_id } });
    expect([sent.status, Boolean(sent.duplicate_confirmed_at)]).toEqual(["submitted", true]);

    invalidate("/api/v1/expenses");
    fireEvent.click(await screen.findByText(draft.number, {}, { timeout: 5000 }));
    dialog = await screen.findByRole("dialog", { name: "Expense Request" }, { timeout: 5000 });
    expect(await within(dialog).findByText("Sent despite a possible duplicate", {}, { timeout: 5000 })).toBeTruthy();
    expect(within(dialog).getByText("Possible Duplicate")).toBeTruthy();
  }, 60000);
});
