"use strict";
/**
 * Leave in suites that test something else (an approval, a card, a figure). Annual needs a relief
 * officer and a handover note on every request (docs/guides/ess.md §6, TB 17/11/2026); a suite
 * whose short Annual requests are only the way to its subject takes that rule off first, on its
 * own rebuilt database, as People could on Leave Types. tests/integration/leave.test.js holds the
 * rule itself.
 */
const annualWithoutCover = (db) =>
  db.query("UPDATE leave_type SET handover_every_request = false WHERE code = 'annual'");

/**
 * The five weekdays of the first week starting on a Monday at least `weeksAhead` weeks from today
 * that holds no public holiday, so a suite's leave lands on working days in any season (a request
 * over Christmas or Easter Monday is refused LEAVE_NO_WORKING_DAYS).
 */
async function workingWeekAhead(db, weeksAhead) {
  const d = new Date(Date.now() + weeksAhead * 7 * 86_400_000);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  for (let tries = 0; tries < 10; tries += 1) {
    const days = Array.from({ length: 5 }, (_, i) => new Date(d.getTime() + i * 86_400_000).toISOString().slice(0, 10));
    const { rows } = await db.query("SELECT 1 FROM public_holiday WHERE holiday_date BETWEEN $1::date AND $2::date LIMIT 1", [days[0], days[4]]);
    if (rows.length === 0) return days;
    d.setUTCDate(d.getUTCDate() + 7);
  }
  throw new Error("no week without a public holiday in the next ten");
}

module.exports = { annualWithoutCover, workingWeekAhead };
