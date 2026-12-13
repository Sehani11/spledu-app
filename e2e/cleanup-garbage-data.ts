import { config } from "dotenv";

// Standalone DB sweep: delete EVERY E2E programme course (and all data hanging off it)
// by category name. Every E2E course is created under an "E2E Category <timestamp>", so
// this reaps them all — including ORPHANED runs that the artifact-based
// `test:e2e:flow:cleanup` never recorded (the data that congests the booking horizon).
//
//   pnpm test:e2e:cleanup:garbage-data            # delete
//   pnpm test:e2e:cleanup:garbage-data -- --dry   # count only, delete nothing
//
// Removes: programme_categories LIKE 'E2E Category%', their programmes, and each
// programme's sessions, enrollments, tutor assignments, country prices, payments, refunds
// and related notifications. Does NOT touch tutor availability or consultation slots — use
// `test:e2e:flow:cleanup` for those (it keys cleanup on the recorded slot/availability ids).

config(); // .env (DATABASE_URL for the pg helpers)
config({ path: ".env.local", override: false });

import { cleanupE2ECategories } from "./helpers/db-cleanup";

async function main() {
  const dryRun = process.argv.includes("--dry") || process.argv.includes("--dry-run");
  const swept = await cleanupE2ECategories({ dryRun });

  if (swept.categories === 0) {
    console.log("No 'E2E Category%' test data found — nothing to remove.");
    return;
  }

  const verb = dryRun ? "Would remove" : "Removed";
  console.log(`${verb} E2E category data:`);
  console.log(`  • categories     ${swept.categories}`);
  console.log(`  • programmes     ${swept.programmes}`);
  console.log(`  • sessions       ${swept.sessions}`);
  console.log(`  • enrollments    ${swept.enrollments}`);
  console.log(`  • assignments    ${swept.assignments}`);
  console.log(`  • country prices ${swept.countryPrices}`);
  console.log(`  • payments       ${swept.payments}`);
  console.log(`  • refunds        ${swept.refunds}`);
  console.log(`  • notifications  ${swept.notifications}`);
  console.log(dryRun ? "\nDry run — nothing was deleted." : "\nDone.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
