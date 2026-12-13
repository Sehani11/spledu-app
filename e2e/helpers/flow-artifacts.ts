import fs from "node:fs";
import path from "node:path";

// A tiny on-disk log of the DB rows a flow spec created, so cleanup can be a
// SEPARATE step: run the flow (data is left in place to inspect in the browser),
// then run the cleanup command, which reads this log and hard-deletes everything.
// Each spec records its course + availability ids here in its `finally` block, so
// even a mid-flow failure still leaves a removable trail.

const LOG_FILE = path.join(__dirname, "..", ".pending-cleanup.json");

export interface FlowArtifact {
  // Programme/course flows key cleanup on the programme; consultation + refund
  // flows have no programme, so they key on the admin slot(s) + checkout payment
  // id(s). The slot-taken refund flow uses `refund` (extra orphan-payment sweep).
  kind?: "programme" | "consultation" | "refund";
  programmeId?: string | null;
  categoryId?: string | null;
  availabilityId?: string | null;
  slotIds?: string[];
  paymentIds?: string[];
  title?: string | null;
  recordedAt: string;
}

export function loadFlowArtifacts(): FlowArtifact[] {
  try {
    const raw = fs.readFileSync(LOG_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** A stable key for de-duping re-runs: the programme, else the slot set, else the title. */
function dedupeKey(a: Partial<FlowArtifact>): string {
  return a.programmeId ?? ((a.slotIds ?? []).join("|") || a.title || "");
}

/**
 * Append a run's artifacts. De-duped by programme (programme flows) or slot set
 * (consultation flows) so re-runs don't stack rows. A no-op if there's nothing
 * removable to record.
 */
export function recordFlowArtifact(a: Omit<FlowArtifact, "recordedAt">): void {
  const hasSomething =
    !!a.programmeId ||
    !!a.categoryId ||
    !!a.availabilityId ||
    (a.slotIds?.length ?? 0) > 0 ||
    (a.paymentIds?.length ?? 0) > 0;
  if (!hasSomething) return;

  const key = dedupeKey(a);
  const list = loadFlowArtifacts().filter((x) => !key || dedupeKey(x) !== key);
  list.push({ ...a, recordedAt: new Date().toISOString() });
  fs.writeFileSync(LOG_FILE, JSON.stringify(list, null, 2));
}

export function clearFlowArtifacts(): void {
  try {
    fs.unlinkSync(LOG_FILE);
  } catch {
    // nothing logged — fine
  }
}

export { LOG_FILE };
