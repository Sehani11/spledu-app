import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { pruneOldSnapshots } from "@/services/db-snapshot.service";

const KEEP_SNAPSHOTS = 14;

async function handler() {
  try {
    const result = await pruneOldSnapshots(KEEP_SNAPSHOTS);
    console.log(
      `[db-snapshot/prune] Kept ${result.kept}, deleted ${result.deleted} snapshot(s).`
    );
    return Response.json({ success: true, ...result });
  } catch (err) {
    console.error("[db-snapshot/prune] Failed:", err);
    return Response.json({ error: String(err) }, { status: 500 });
  }
}

export const POST = verifySignatureAppRouter(handler);
