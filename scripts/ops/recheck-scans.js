#!/usr/bin/env node
"use strict";
/**
 * Run the virus scan again, once, for every file from outside still `pending` an hour after it
 * arrived: the files whose `media-scan` job ran out of retries (System Health fault #2 of
 * 07/12/2026: an image the pipeline refused after its scan was retried ten times and left pending,
 * reading "still being checked" for ever).
 *
 *   sudo -u mycity node --env-file=/srv/mycity/prod/shared/.env scripts/ops/recheck-scans.js
 *   ... --dry-run          list the files, change nothing
 *
 * Run from the release (`cd /srv/mycity/<env>/current`), once that release carries the
 * `refused` state (migration 0520). Each file goes through the job's own handler, so the
 * outcome is the one a fresh job would reach: clean and served, infected, or refused. A file
 * clamd cannot reach is left pending and named. It prints one line a file and changes nothing
 * else; running it again finds only what is still pending.
 */
const DRY_RUN = process.argv.includes("--dry-run");

async function main() {
  const { pool } = require("../../src/config/db");
  const mediaScan = require("../../src/jobs/handlers/media-scan");
  const { rows } = await pool.query(
    `SELECT document_id, original_name, created_at FROM document
      WHERE scan_status = 'pending' AND created_at < now() - interval '1 hour'
      ORDER BY created_at, document_id`,
  );
  console.log(`${rows.length} file(s) from outside still pending after an hour${DRY_RUN ? " (dry run)" : ""}`);
  let failed = 0;
  for (const row of rows) {
    const name = `${row.document_id} ${row.original_name || ""} (${row.created_at.toISOString()})`;
    if (DRY_RUN) {
      console.log(`  ${name}`);
      continue;
    }
    try {
      const out = await mediaScan({ data: { document_id: row.document_id } });
      console.log(`  ${name}: ${out.scan_status || out.skipped}`);
    } catch (err) {
      failed += 1;
      console.log(`  ${name}: still pending, ${err.message}`);
    }
  }
  return failed;
}

async function close() {
  await Promise.allSettled([require("../../src/config/db").pool.end()]);
}

if (require.main === module) {
  main()
    .then(async (failed) => {
      await close();
      process.exit(failed ? 1 : 0);
    })
    .catch(async (err) => {
      console.error(`could not finish: ${err && err.stack ? err.stack : err}`);
      await close();
      process.exit(1);
    });
}

module.exports = { main };
