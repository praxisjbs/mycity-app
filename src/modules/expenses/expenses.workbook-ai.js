"use strict";
/**
 * Suggest Categories on the expenses workbook import's Map Values (docs/guides/expenses.md §6.9
 * rule 5, §9; job Fast, chosen by JBS Praxis, 09/12/2026): the descriptions the keyword rules could
 * not place, up to 25 at a time, each given a category by the model, from its words alone. A
 * suggestion: the person confirms or changes every one on Map Values before the import saves
 * anything. Nothing is kept here, and no call is made inside a transaction.
 *
 *   suggestCategories()  POST /expenses/workbook/category-suggestions, prompt
 *                        `expense-workbook-categorise`, answer ExpenseWorkbookCategorySuggestions
 */
const c = require("@mycity/contract");
const { pool } = require("../../config/db");
const ai = require("../../services/ai/llm.service");
const drafts = require("../../services/ai/drafts");
const categories = require("../expense_categories/expense_categories.service");
const { SALARIES_PENDING } = require("./expenses.import");

const MODULE = "expenses";

const off = (reason) => ({ available: false, reason, suggestions: [] });

/** Every category a workbook row may take, Salaries among them, by folded name. */
async function choices(db) {
  const list = await categories.offeredForSuggestion(db, { withReserved: true });
  const byName = new Map(list.map((o) => [o.name.trim().toLowerCase(), o.id]));
  if (!byName.has("salaries")) byName.set("salaries", SALARIES_PENDING);
  const names = [...new Set([...list.map((o) => o.name), "Salaries"])];
  return { names, idOf: (name) => (name ? byName.get(String(name).trim().toLowerCase()) || null : null) };
}

/**
 * @param {object} user  req.user
 * @param {{values: string[]}} body  ExpenseWorkbookCategoryHint
 */
async function suggestCategories(user, body) {
  const values = body.values || [];
  const { names, idOf } = await choices(pool);
  const now = await drafts.availability(pool, MODULE);
  if (!now.available) return off(now.reason);
  let run;
  try {
    run = await ai.complete({
      purpose: "expense-workbook-categorise",
      module: MODULE,
      actor: user,
      input: { descriptions: values, categories: names },
      output: c.expenses.ExpenseWorkbookCategoryPick,
      egress: "external",
      temperature: 0,
    });
  } catch (err) {
    const reason = drafts.offReason(err);
    if (reason) return off(reason);
    throw err;
  }
  const picks = new Map(((run && run.output && run.output.picks) || []).map((p) => [p.index, p.category]));
  return {
    available: true,
    reason: null,
    suggestions: values.map((value, i) => {
      const name = picks.get(i) || null;
      const id = idOf(name);
      return { value, expense_category_id: id, category: id ? names.find((n) => n.toLowerCase() === name.trim().toLowerCase()) : null };
    }),
  };
}

module.exports = { suggestCategories };
