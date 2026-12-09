"use strict";
/**
 * The expenses workbook's cleaning rules (docs/guides/expenses.md §6.9 rules 4 and 5). Pure: no
 * database, no model. The importer (expenses.import.js) runs every cell through here before a row is
 * matched or written, so the same cell always cleans the same way and its fingerprint holds.
 *
 *   readCellDate()   a Date Paid cell: a real date cell, a serial, or day-first text ("31/1/26")
 *   repairDates()    real date cells a sheet read month-first, swapped back when the order says so
 *   cleanPurpose()   a Description as a purpose, "What · Where", its items when it lists several
 *   cleanPayee()     a Paid To cell without figures or shouting
 *   categoryFor()    the category a description reads as, by keyword rules; null when none
 *   payeeTypeOf()    the old sheet's Category column (Staff, DTT, Vendor, Creator, Partnership)
 *   fingerprint()    a row's date, payee and description, tidied, for matching it again
 */
const { readDate } = require("../../shared/spreadsheet/day-first-cells");
const lagos = require("../../shared/time/lagos");

const tidy = (v) =>
  v === null || v === undefined
    ? ""
    : String(v)
        .replace(/[\u00a0\s]+/g, " ")
        .trim();

/* ------------------------------------------------------------------ *
 * Dates
 * ------------------------------------------------------------------ */

const pad = (n) => String(n).padStart(2, "0");

/**
 * A Date Paid cell. `real` is true for a date cell the sheet itself held as a date (which a sheet
 * may have read month-first); typed text is day-first, and a two-digit year is this century's.
 * @returns {{date: string|null, real: boolean, error: string|null}}
 */
function readCellDate(cell) {
  if (cell === null || cell === undefined || tidy(cell) === "") return { date: null, real: false, error: "is required" };
  if (cell instanceof Date || typeof cell === "number" || /^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(tidy(cell))) {
    const r = readDate(cell instanceof Date || typeof cell === "number" ? cell : tidy(cell));
    return { date: r.date, real: Boolean(r.date) && !/^\d{4}-\d{2}-\d{2}$/.test(tidy(cell)), error: r.error };
  }
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(tidy(cell));
  if (m) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const iso = `${year}-${pad(m[2])}-${pad(m[1])}`;
    return lagos.isDate(iso) ? { date: iso, real: false, error: null } : { date: null, real: false, error: "is not a real date" };
  }
  const r = readDate(tidy(cell));
  return { date: r.date, real: false, error: r.date ? null : r.error || "should be day-first, like 04/12/2025" };
}

const dayNumber = (iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;

/** The date with its day and month swapped, or null when that is not a date. */
function swapped(iso) {
  const day = Number(iso.slice(8, 10));
  const month = Number(iso.slice(5, 7));
  if (day > 12 || day === month) return null;
  const out = `${iso.slice(0, 4)}-${pad(day)}-${pad(month)}`;
  return lagos.isDate(out) ? out : null;
}

/** How far a date may sit from its neighbours and still be in order, in days. */
const SLACK = 10;

/**
 * Real date cells a sheet read month-first ("04/12/25" kept as 12 April), put back. A sheet is kept
 * in the order things were paid, so a real date cell whose day is 12 or less, that sits out of order
 * between the dates around it, and whose swapped day and month would fit there, is read swapped.
 * Typed dates are never touched. A date after today is never taken as a neighbour (a typo such as
 * 28/6/28 would throw every date after it out of order), and a real date cell after today is read
 * swapped where that fits. Mutates nothing.
 * @param {Array<{date: string|null, real: boolean}>} dates  in sheet order
 * @returns {Array<{date: string|null, swapped: boolean}>}
 */
function repairDates(dates, today = lagos.today()) {
  const out = dates.map((d) => ({ date: d.date, swapped: false }));
  const near = (i, step) => {
    for (let j = i + step; j >= 0 && j < dates.length; j += step) {
      const d = out[j].date;
      if (d && d <= today && (!dates[j].real || !swapped(d))) return d;
    }
    return null;
  };
  for (let i = 0; i < dates.length; i += 1) {
    const d = dates[i];
    if (!d.date || !d.real) continue;
    const other = swapped(d.date);
    if (!other) continue;
    const before = near(i, -1);
    const after = near(i, 1);
    if (!before && !after) continue;
    const fits = (iso) =>
      (!before || dayNumber(iso) >= dayNumber(before) - SLACK) && (!after || dayNumber(iso) <= dayNumber(after) + SLACK);
    if ((!fits(d.date) || d.date > today) && fits(other) && other <= today) out[i] = { date: other, swapped: true };
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Words
 * ------------------------------------------------------------------ */

/** Misspellings MyCity's sheet holds, fixed wherever they stand. */
const SPELLING = [
  [/\blaunc[jh]\b/gi, "launch"],
  [/\bferuary\b/gi, "February"],
  [/\brecieved\b/gi, "received"],
  [/\bdiapatch\b/gi, "dispatch"],
  [/\bcaprenter\b/gi, "carpenter"],
  [/\bpayement\b/gi, "payment"],
  [/\blogistcs\b/gi, "logistics"],
  [/\blogustics\b/gi, "logistics"],
  [/\bfof\b/gi, "for"],
  [/\bfestivat\b/gi, "festival"],
  [/\bmarkerting\b/gi, "marketing"],
  [/\breccee\b/gi, "recce"],
  [/\bfastes finger\b/gi, "fastest finger"],
  [/\bmerchandize\b/gi, "merchandise"],
];

/** Words kept in capitals, and names kept as their owners spell them. */
const KEEP = new Map(
  [
    "DTT", "DTTs", "MTN", "GTCO", "PR", "AFRIFF", "UGC", "TV", "ID", "VI", "PH", "CEO", "HR", "EPL", "AMVCA", "BCC",
    "UK", "MOT", "PM2AM", "CAC", "POS", "ICM", "FCT", "MyLagosApp", "MyCityApp", "MyLagos", "TikTok", "CapCut", "MiFi",
    "Instagram", "Uber", "Bolt", "Lagos", "Abuja", "Enugu", "Ibadan", "Kano", "Aba", "Imo", "Ikoyi", "Ikeja", "Lekki",
    "Festac", "Felabration", "Gameland", "Herconomy", "Eko",
  ].map((w) => [w.toLowerCase(), w]),
);

const fixSpelling = (s) => SPELLING.reduce((acc, [re, to]) => acc.replace(re, to), s);

/** True when most letters are capitals: a cell typed with Caps Lock. */
function shouting(s) {
  const letters = s.replace(/[^A-Za-z]/g, "");
  if (letters.length < 4) return false;
  return letters.replace(/[^A-Z]/g, "").length / letters.length > 0.7;
}

/** Each word as KEEP spells it. */
const keepWords = (s) => s.replace(/[A-Za-z][A-Za-z0-9]*/g, (w) => KEEP.get(w.toLowerCase()) || w);

/** A cell in sentence case when it was typed in capitals; spacing and spelling tidied either way. */
function sentence(text) {
  let s = fixSpelling(tidy(text))
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,;])(?=\S)/g, "$1 ");
  if (shouting(s)) s = s.toLowerCase();
  s = keepWords(s);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const capital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/* ------------------------------------------------------------------ *
 * Description → purpose
 * ------------------------------------------------------------------ */

/** A description's leading phrase and the "What" it becomes; what follows is the "Where". */
const LEADS = [
  [/^(?:team'?s?\s+)?(?:logistics|transportation|transport|ride|bolt|uber)(?:\s+and\s+[a-z]+)?\s+(?:to|for|of|from)\s+/i, "Transport"],
  [/^(?:team'?s?\s+)?(?:logistics|transportation|transport)\s*$/i, "Transport"],
  [/^dispatch\s+(?:of|for|to)\s+/i, "Dispatch"],
  [/^delivery\s+(?:of|for|to)\s+/i, "Delivery"],
  [/^printing\s+(?:of|for)\s+/i, "Printing"],
  [/^production\s+(?:of|for)\s+/i, "Production"],
  [/^part\s+payment\s+(?:for|to|of)\s+/i, "Part payment"],
  [/^full\s+payment\s+(?:for|to|of)\s+/i, "Full payment"],
  [/^balance(?:\s+payment)?\s+(?:for|of|to)\s+/i, "Balance"],
  [/^payment\s+(?:for|to|of)\s+/i, "Payment"],
  [/^(?:team'?s?\s+)?expenses?\s+(?:to|for|at)\s+/i, "Team expenses"],
  [/^dtts?\s+(?:and\s+team\s+|&\s+team\s+)?activation\s+(?:at|for)\s+/i, "DTT activation"],
  [/^dtts?\s+payment\s+(?:for|at)?\s*/i, "DTT payment"],
  [/^activation\s+(?:at|for)\s+/i, "Activation"],
  [/^purchase\s+of\s+/i, "Purchase"],
  [/^hotel\s+(?:reservation|booking)\s+for\s+/i, "Hotel"],
  [/^(tiktok|instagram|google)\s+ads?\s+(?:for|on)\s+/i, null],
  [/^salar(?:y|ies)\s+(?:for|of)\s+/i, "Salaries"],
];

/** "MTN Office- Day 1" is "MTN Office, day 1". */
const tidyWhere = (s) =>
  s
    .replace(/\s*[-–]\s*(day|week|batch|part)\s*(\d+)/gi, (_, w, n) => `, ${w.toLowerCase()} ${n}`)
    .replace(/\s*[-–]\s*$/, "")
    .trim();

/** One item as "What · Where", or the item itself when no leading phrase is read. */
function phrase(item) {
  const s = sentence(item);
  for (const [re, what] of LEADS) {
    const m = re.exec(s);
    if (!m) continue;
    const where = tidyWhere(s.slice(m[0].length));
    const label = what || `${KEEP.get(m[1].toLowerCase()) || capital(m[1].toLowerCase())} ads`;
    return where ? `${label} · ${capital(where)}` : label;
  }
  return tidyWhere(s);
}

/** A cell's items: split at commas and semicolons outside brackets, "and" before the last dropped. */
function itemsOf(text) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of tidy(text)) {
    if (ch === "(") depth += 1;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if ((ch === "," || ch === ";" || ch === "\n") && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((p) => tidy(p).replace(/^and\s+/i, "").replace(/\.$/, "")).filter(Boolean);
}

const LEAD_WORD = /^(?:team'?s?\s+)?(?:logistics|transportation|transport|dispatch|delivery|printing|production|payment|balance|dtts?|activation|ads?|tiktok|instagram|data|airtime|purchase|expenses?)\b/i;

/**
 * Whether a cell lists several payments in one ("Logistics to MTN Office- Day 1, Logistics to Polo
 * Club"), not one payment that names several things ("Hotel Reservation for Judit, John, Gideon").
 */
function isLump(items) {
  if (items.length < 2) return false;
  const leads = items.filter((i) => LEAD_WORD.test(i)).length;
  if (leads >= 2) return true;
  return items.length >= 3 && items.filter((i) => i.split(" ").length >= 2).length >= 3;
}

const PURPOSE_MAX = 200;
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/**
 * A Description as the request's purpose, in one pattern, "What · Where": spacing, capitals and
 * spelling tidied and a leading phrase read. A cell listing several payments is one request with its
 * items listed: its purpose is the first item and how many more, `items` every item cleaned.
 * @returns {{purpose: string, items: string[]|null, original: string}}
 */
function cleanPurpose(text) {
  const original = tidy(text);
  if (!original) return { purpose: "", items: null, original };
  const parts = itemsOf(original);
  if (isLump(parts)) {
    const items = parts.map(phrase);
    const more = items.length - 1;
    return { purpose: clip(`${items[0]} and ${more} more`, PURPOSE_MAX), items, original };
  }
  return { purpose: clip(phrase(original), PURPOSE_MAX), items: null, original };
}

/* ------------------------------------------------------------------ *
 * Paid To
 * ------------------------------------------------------------------ */

const SMALL = new Set(["and", "of", "the", "for", "&"]);

/**
 * A payee as a name: figures typed into it dropped ("Ebuka- 20,000" is Ebuka), capitals or
 * lower case made a name's ("ADANNA HANATU ADAKA" is Adanna Hanatu Adaka). Mixed case is kept.
 */
function cleanPayee(cell) {
  let s = tidy(cell)
    .replace(/\s*[-–:,(]?\s*(?:₦|n|ngn)?\s*\d[\d,.]*\s*k?\)?\s*$/i, "")
    .replace(/\s*[-–:,]\s*$/, "")
    .trim();
  const letters = s.replace(/[^A-Za-z]/g, "");
  const upper = letters && letters === letters.toUpperCase();
  const lower = letters && letters === letters.toLowerCase();
  if (upper || lower)
    s = s
      .toLowerCase()
      .split(" ")
      .map((w, i) => (i > 0 && SMALL.has(w) ? w : KEEP.get(w) || w.replace(/(^|[-'])([a-z])/g, (_, p, ch) => p + ch.toUpperCase())))
      .join(" ");
  return s.slice(0, 150);
}

/* ------------------------------------------------------------------ *
 * Category and payee type
 * ------------------------------------------------------------------ */

/**
 * The keyword rules, in order: the first that matches places the row. Names are the twelve
 * suggested categories (expense_categories.service SUGGESTED) and Salaries.
 */
const CATEGORY_RULES = [
  [/\bsalar(?:y|ies)\b|\bnet pay\b/i, "Salaries"],
  [/^(?:transport|dispatch|delivery)\b/i, "Travel and Transport"],
  [/\bfastest finger|\bwinners?\b|\bprizes?\b|\bgive ?aways?\b|\btrivia\b|\bgift\b/i, "Prizes and Giveaways"],
  [/\bdata\b|\bairtime\b|\bsubscriptions?\b|\bmifi\b|\bcapcut\b|\binternet\b/i, "Data Airtime and Subscriptions"],
  [/\bhand ?fans?\b|\bt-?shirts?\b|\bjotters?\b|\bprinting\b|\bbranding\b|\bbranded\b|\bbanners?\b|\benvelopes?\b|\bnotebooks?\b|\bdiar(?:y|ies)\b|\bpens?\b|\bwrist ?bands?\b|\bcube box|\bpaper bags?\b|\bmerch|\bflags?\b|\btent cards?\b|\bid cards?\b|\beasels?\b|\bbackdrop\b|\bneck tags?\b/i, "Branded Items and Printing"],
  [/\bads?\b|\badverts?\b|\badvertis|\bradio\b|\bbella ?naija\b|\bsponsored\b|\bboost|\bblogs?\b|\bpage posts?\b|\bmedia services?\b|\bgoogle marketing\b/i, "Advertising and Media"],
  [/\binfluencers?\b|\bcreators?\b|\bugc\b|\bpr\b|\bpress\b|\bbloggers?\b|\btalking head/i, "Influencers and PR"],
  [/\bhotel\b|\baccommodation\b|\blunch\b|\bdinner\b|\bbrunch\b|\bbreakfast\b|\bfeeding\b|\bbuffet\b|\bfood\b|\bdrinks?\b|\bcake\b|\bmeals?\b|\blodging\b/i, "Accommodation and Meals"],
  [/\bshoots?\b|\bphotoshoot\b|\bvideo|\bphotograph|\bcontents?\b|\bmodels?\b|\bmake-?up\b|\bediting\b|\breels?\b|\bjingle\b|\bcoverage\b/i, "Content and Production"],
  [/\bdtts?\b|\bactivations?\b|\bevents?\b|\bfestival\b|\bfest\b|\bconcert\b|\bparty\b|\bbooth\b|\bsummit\b|\bconference\b|\bexpo\b|\bhangout\b|\brecce\b|\bawards?\b|\bgathering\b|\bfiesta\b|\bphotobooth\b|\bspin and win\b|\btickets?\b/i, "Events and Activations"],
  [/\blogistics\b|\btransport|\bride\b|\buber\b|\bbolt\b|\bwaybill\b|\bflight\b|\bfuel\b|\btaxi\b|\bairport\b|\btravel\b/i, "Travel and Transport"],
  [/\blegal\b|\blawyer\b|\bseal\b|\bcac\b|\bregistration\b|\baudit\b|\bconsult|\btrademark\b|\bscuml\b|\bcertificate\b/i, "Legal and Professional Services"],
  [/\boffice\b|\bstationery\b|\bcleaning\b|\brent\b/i, "Office and Admin"],
  [/\blaptop\b|\bphones?\b|\bcamera\b|\bmic\b|\bmicrophone\b|\bring light\b|\btripod\b|\bequipment\b/i, "Equipment"],
];

/** The category a cleaned purpose (or the description as typed) reads as; null when no rule places it. */
function categoryFor(purpose, original = "") {
  for (const text of [purpose, original]) {
    const hit = CATEGORY_RULES.find(([re]) => re.test(String(text || "")));
    if (hit) return hit[1];
  }
  return null;
}

/** The old sheet's Category column was who was paid. */
const PAYEE_TYPES = new Map([
  ["staff", "staff"],
  ["dtt", "task_team"],
  ["dtts", "task_team"],
  ["task team", "task_team"],
  ["vendor", "vendor"],
  ["creator", "vendor"],
  ["fastes finger", "vendor"],
  ["fastest finger", "vendor"],
  ["partnership", "partner"],
  ["partner", "partner"],
]);

/** The payee type the old Category column names; null for anything else (".." and blanks). */
const payeeTypeOf = (cell) => PAYEE_TYPES.get(tidy(cell).toLowerCase()) || null;

/* ------------------------------------------------------------------ *
 * Matching
 * ------------------------------------------------------------------ */

const fold = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "");

/**
 * A row's fingerprint: its date, payee and description, tidied, and how many rows with the same
 * three came before it in the file (`occurrence`, from 1), so two real payments alike stay two. The
 * amount is left out on purpose: a changed amount is the same row, asked about, never a new one.
 */
function fingerprint({ paid_on: paidOn, payee, description, occurrence = 1 }) {
  return `wb:${paidOn}:${fold(payee).slice(0, 60)}:${fold(description).slice(0, 120)}:${occurrence}`;
}

module.exports = {
  tidy,
  readCellDate,
  repairDates,
  sentence,
  cleanPurpose,
  cleanPayee,
  categoryFor,
  payeeTypeOf,
  fingerprint,
  itemsOf,
  isLump,
  CATEGORY_RULES,
};
