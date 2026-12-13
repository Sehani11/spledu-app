import { config } from "dotenv";

// Standalone teardown for the programme/group flow specs — run it AFTER you've
// inspected the leftover data in the browser. It reads the artifact log the specs
// wrote (e2e/.pending-cleanup.json), hard-deletes each run's course + everything
// hanging off it (sessions, enrollment, assignment, payments) plus the tutor's
// availability slot, verifies nothing is left, then clears the log.
//
//   pnpm test:e2e:flow:cleanup

config(); // .env (DATABASE_URL for the pg helpers)
config({ path: ".env.local", override: false });

import {
  cleanupProgrammeFlow,
  getProgrammeFlowResidue,
  cleanupConsultationFlow,
  getConsultationFlowResidue,
  cleanupArtifacts,
} from "./helpers/db-cleanup";
import {
  loadFlowArtifacts,
  clearFlowArtifacts,
} from "./helpers/flow-artifacts";

async function main() {
  const artifacts = loadFlowArtifacts();
  if (artifacts.length === 0) {
    console.log("No pending E2E flow data to clean up.");
    return;
  }

  console.log(`Cleaning up ${artifacts.length} recorded flow run(s)…\n`);
  let allClear = true;

  for (const a of artifacts) {
    const label = a.title ?? a.programmeId ?? ((a.slotIds ?? []).join(", ") || "(unknown)");

    // Slot-taken refund flow: slot + the two race payments (+ the UI hold's), with
    // an extra sweep for the strict-mode double-fire orphan payments.
    if (a.kind === "refund") {
      const slotId = a.slotIds?.[0];
      await cleanupArtifacts({ slotId, paymentIds: a.paymentIds ?? [] });
      const residue = await getConsultationFlowResidue({
        slotIds: a.slotIds ?? [],
        paymentIds: a.paymentIds ?? [],
      });
      const leftover = Object.values(residue).reduce((s, n) => s + n, 0);
      if (leftover > 0) allClear = false;
      console.log(`  • ${label}: ${leftover === 0 ? "removed ✓" : "RESIDUE " + JSON.stringify(residue)}`);
      continue;
    }

    // Consultation flows have no programme — key cleanup on the admin slot(s).
    const isConsultation = a.kind === "consultation" || (!a.programmeId && (a.slotIds?.length ?? 0) > 0);

    if (isConsultation) {
      await cleanupConsultationFlow({
        slotIds: a.slotIds ?? [],
        paymentIds: a.paymentIds ?? [],
        availabilityId: a.availabilityId,
      });
      const residue = await getConsultationFlowResidue({
        slotIds: a.slotIds ?? [],
        paymentIds: a.paymentIds ?? [],
        availabilityId: a.availabilityId,
      });
      const leftover = Object.values(residue).reduce((s, n) => s + n, 0);
      if (leftover > 0) allClear = false;
      console.log(`  • ${label}: ${leftover === 0 ? "removed ✓" : "RESIDUE " + JSON.stringify(residue)}`);
      continue;
    }

    await cleanupProgrammeFlow({
      programmeId: a.programmeId,
      availabilityId: a.availabilityId,
      categoryId: a.categoryId,
    });
    const residue = await getProgrammeFlowResidue({
      programmeId: a.programmeId,
      availabilityId: a.availabilityId,
      categoryId: a.categoryId,
    });
    const leftover = Object.values(residue).reduce((s, n) => s + n, 0);
    if (leftover > 0) allClear = false;
    console.log(`  • ${label}: ${leftover === 0 ? "removed ✓" : "RESIDUE " + JSON.stringify(residue)}`);
  }

  if (allClear) {
    clearFlowArtifacts();
    console.log("\nDone — all flow data removed and the log cleared.");
  } else {
    console.error("\nSome rows were not removed; leaving the log in place to retry.");
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
