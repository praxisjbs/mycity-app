"use strict";
/**
 * The expenses workbook's cleaning rules and how the importer reads a workbook (docs/guides/
 * expenses.md §6.9 rules 3 to 6). Pure: made-up rows shaped like the old sheet and the template.
 */
const clean = require("./expenses.clean");
const { extract, WORKBOOK_REF } = require("./expenses.import");

const date = (iso) => new Date(`${iso}T00:00:00.000Z`);

describe("Date Paid", () => {
  test("typed text is day-first, a two-digit year this century's; a real date cell is marked real", () => {
    expect(clean.readCellDate("31/1/26")).toEqual({ date: "2026-01-31", real: false, error: null });
    expect(clean.readCellDate("04/12/2025")).toEqual({ date: "2025-12-04", real: false, error: null });
    expect(clean.readCellDate(date("2026-02-07"))).toMatchObject({ date: "2026-02-07", real: true });
    expect(clean.readCellDate("20/10/20025").date).toBeNull();
    expect(clean.readCellDate(null)).toMatchObject({ date: null, error: "is required" });
  });

  test("a real date cell out of order whose day and month swapped fit is read swapped; typed dates never are", () => {
    const cells = [
      { date: "2026-03-02", real: false },
      { date: "2026-05-03", real: true }, // 5 March read month-first
      { date: "2026-03-06", real: false },
      { date: "2026-03-07", real: true }, // in order: kept
    ];
    expect(clean.repairDates(cells)).toEqual([
      { date: "2026-03-02", swapped: false },
      { date: "2026-03-05", swapped: true },
      { date: "2026-03-06", swapped: false },
      { date: "2026-03-07", swapped: false },
    ]);
    expect(clean.repairDates([{ date: "2026-05-03", real: false }, { date: "2026-03-06", real: false }])[0].swapped).toBe(false);
  });

  test("a typed date after today is never a neighbour, and a real date cell after today is read swapped where it fits", () => {
    const cells = [
      { date: "2026-06-24", real: false },
      { date: "2028-06-28", real: false }, // "28/6/28", a typo for 2026
      { date: "2026-01-07", real: true }, // 1 July read month-first
      { date: "2026-06-07", real: true }, // 6 July
      { date: "2026-07-14", real: false },
    ];
    expect(clean.repairDates(cells, "2026-12-09").map((d) => d.date)).toEqual(["2026-06-24", "2028-06-28", "2026-07-01", "2026-07-06", "2026-07-14"]);
    const ahead = [{ date: "2026-11-11", real: false }, { date: "2026-12-11", real: true }, { date: "2026-11-20", real: false }];
    expect(clean.repairDates(ahead, "2026-12-09")[1]).toEqual({ date: "2026-11-12", swapped: true });
  });
});

describe("Description as a purpose", () => {
  test("one pattern, What · Where, spelling and capitals tidied", () => {
    expect(clean.cleanPurpose("Logistics to MTN Office- Day 1").purpose).toBe("Transport · MTN Office, day 1");
    expect(clean.cleanPurpose("Dispatch of handfans").purpose).toBe("Dispatch · Handfans");
    expect(clean.cleanPurpose("PRINTING AND ENVELOPES").purpose).toBe("Printing and envelopes");
    expect(clean.cleanPurpose("payement for caprenter").purpose).toBe("Payment · Carpenter");
    expect(clean.cleanPurpose("  Logistics to   Polo Club   ").original).toBe("Logistics to Polo Club");
  });

  test("a cell listing several payments is one request with its items; one payment naming several people is not", () => {
    const lump = clean.cleanPurpose("Logistics to MTN Office- Day 1, Logistics to Polo Club, Fire and Rescue Service");
    expect(lump.purpose).toBe("Transport · MTN Office, day 1 and 2 more");
    expect(lump.items).toEqual(["Transport · MTN Office, day 1", "Transport · Polo Club", "Fire and Rescue Service"]);
    expect(clean.cleanPurpose("Hotel Reservation for Ada, Bayo, Chika").items).toBeNull();
  });
});

describe("Paid To, category and payee type", () => {
  test("figures and shouting are taken out of a payee; mixed case is kept", () => {
    expect(clean.cleanPayee(" Ebuka- 20,000")).toBe("Ebuka");
    expect(clean.cleanPayee("ADANNA HANATU ADAKA")).toBe("Adanna Hanatu Adaka");
    expect(clean.cleanPayee("FAVOUR AND KOSY")).toBe("Favour and Kosy");
    expect(clean.cleanPayee("Temidayo Idowu-Agida")).toBe("Temidayo Idowu-Agida");
  });

  test("keyword rules place a description; what they cannot place is null", () => {
    expect(clean.categoryFor("Transport · Polo Club")).toBe("Travel and Transport");
    expect(clean.categoryFor("Production of 500 handfans")).toBe("Branded Items and Printing");
    expect(clean.categoryFor("DTT activation · Shuffles event")).toBe("Events and Activations");
    expect(clean.categoryFor("Salary for March")).toBe("Salaries");
    expect(clean.categoryFor("Fastest Finger winner")).toBe("Prizes and Giveaways");
    expect(clean.categoryFor("Round table")).toBeNull();
  });

  test("the old Category column was who was paid", () => {
    expect(clean.payeeTypeOf("Staff")).toBe("staff");
    expect(clean.payeeTypeOf("DTT")).toBe("task_team");
    expect(clean.payeeTypeOf("Creator")).toBe("vendor");
    expect(clean.payeeTypeOf("Partnership")).toBe("partner");
    expect(clean.payeeTypeOf("..")).toBeNull();
  });

  test("a fingerprint leaves the amount out, and counts repeats", () => {
    const a = clean.fingerprint({ paid_on: "2026-01-31", payee: "Ebuka- 20,000", description: "Logistics to Polo Club", occurrence: 1 });
    const b = clean.fingerprint({ paid_on: "2026-01-31", payee: "ebuka 20000", description: "LOGISTICS TO POLO CLUB", occurrence: 1 });
    expect(a).toBe(b);
    expect(clean.fingerprint({ paid_on: "2026-01-31", payee: "Ebuka", description: "x", occurrence: 2 })).not.toBe(clean.fingerprint({ paid_on: "2026-01-31", payee: "Ebuka", description: "x", occurrence: 1 }));
  });
});

describe("the workbook, as the importer reads it", () => {
  const oldSheet = {
    name: "2026",
    rows: [
      ["Daily Expenditure Sheet"],
      [null, null, null, null, null, " TOTAL TO DATE:", null, 95000],
      [null, "DATE OF PAYMENT", "PAID TO", "DEPARTMENT", "PAYMENT METHOD", "DESCRIPTION", "CATEGORY", "AMOUNT", "NOTES"],
      [null, "31/1/26", "Favour", "Marketing/Sales", "BANK TRANSFER", "Logistics to Polo Club", "Staff", 27700, null],
      [null, "31/1/26", " Ebuka- 20,000", "Marketing/Sales", "BANK TRANSFER", "Logistics to Polo Club", "Staff", 20000, null],
      [null, "31/1/26", "Ebuka", "N/A", "BANK TRANSFER", "Logistics to Polo Club", "Staff", 20000, null],
      [null, date("2026-02-07"), "Ikeja Prints", "N/A", "BANK TRANSFER", "Printing of 200 jotters", "Vendor", 45000, "Paid in full"],
      [null, null, null, null, null, "Total to date:", null, 112700],
    ],
  };
  const headless = { name: "Sheet4", rows: [[null, date("2026-02-09"), "Kola", "N/A", "BANK TRANSFER", "Round table lunch", "..", 2300]] };
  const projects = { name: "Projects", rows: [["Project Expenditure Sheet"], ["SPRING CAMPAIGN", null], ["Printing of 200 jotters", 45000], ["TOTAL AMOUNT SPENT", 45000]] };

  test("the old tabs are read, title and total rows skipped, a headless tab takes the columns before it", () => {
    const { rows, notes } = extract([oldSheet, projects, headless]);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatchObject({ paid_on: "2026-01-31", payee_name: "Favour", payee_type: "staff", department: "Marketing/Sales", category: "Travel and Transport", purpose: "Transport · Polo Club", amount: "27700.00", payment_method: "BANK TRANSFER" });
    expect(rows[1].payee_name).toBe("Ebuka");
    expect(rows[2].department).toBeNull();
    expect(rows[2].checks).toBe("Same date, payee, amount and description as row 3");
    expect(rows[3]).toMatchObject({ category: "Branded Items and Printing", project: "SPRING CAMPAIGN", note: "Paid in full" });
    expect(rows[4]).toMatchObject({ payee_name: "Kola", payee_type: null, category: "Accommodation and Meals" });
    expect(notes[0]).toBe("Read 2026, Projects, Sheet4");
    expect(notes.join(" ")).toMatch(/1 title and total rows were skipped/);
  });

  test("payments alike in date, payee and amount but not description are not flagged; a date after today is", () => {
    const sheet = {
      name: "2026",
      rows: [
        [null, "DATE OF PAYMENT", "PAID TO", "DEPARTMENT", "PAYMENT METHOD", "DESCRIPTION", "CATEGORY", "AMOUNT"],
        [null, "28/11/26", "Obi Nwoye", "N/A", "BANK TRANSFER", "DTT payment for Laughter Fest", "DTT", 45000],
        [null, "28/11/26", "Obi Nwoye", "N/A", "BANK TRANSFER", "DTT payment for Felabration", "DTT", 45000],
        [null, "28/6/38", "The Team", "HR", "BANK TRANSFER", "Staff salary June", "Staff", 900000],
      ],
    };
    const { rows } = extract([sheet]);
    expect(rows.map((r) => r.checks)).toEqual([null, null, "Date Paid is after today"]);
  });

  test("each row with no Ref has its own fingerprint; the same payee, day and words twice are two", () => {
    const { rows } = extract([oldSheet]);
    expect(rows.every((r) => r.row_key)).toBe(true);
    expect(new Set(rows.map((r) => r.row_key)).size).toBe(rows.length);
    expect(rows[1].row_key).not.toBe(rows[2].row_key);
  });

  test("the downloaded template is read by its header; a Ref keeps its row", () => {
    const template = {
      name: "Expenses",
      rows: [
        ["Ref", "Date Paid", "Paid To", "Payee Type", "Department", "Category", "Description", "Amount", "Payment Method", "Project", "Notes"],
        ["EXP-0457", date("2026-11-02"), "Ikeja Prints", "Vendor", "Marketing", "Branded Items and Printing", "Printing · Jotters", 45000, "Bank Transfer", null, null],
        ["W0012-001", "03/12/2026", "Kola", "Staff", null, "Travel and Transport", "Transport · Ikoyi", 5000, "Cash", null, null],
      ],
    };
    const { rows } = extract([template]);
    expect(rows.map((r) => [r.ref, r.row_key])).toEqual([["EXP-0457", undefined], ["W0012-001", undefined]]);
    expect(rows[1]).toMatchObject({ paid_on: "2026-12-03", payee_type: "Staff", category: "Travel and Transport", amount: "5000.00" });
    expect(WORKBOOK_REF.test("W0012-001")).toBe(true);
    expect(WORKBOOK_REF.test("EXP-0457")).toBe(false);
  });

  test("a workbook that is neither is refused", () => {
    expect(() => extract([{ name: "Sheet1", rows: [["Name", "Phone"], ["Ada", "0803"]] }])).toThrow(/not the expenses workbook/);
  });
});
