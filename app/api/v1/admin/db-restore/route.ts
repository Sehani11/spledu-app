import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { getLatestSnapshotPath, restoreDbSnapshot } from "@/services/db-snapshot.service";

async function handler(request: Request) {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    return Response.json({ error: "DATABASE_URL is not set" }, { status: 500 });
  }

  console.log("[db-restore] Looking for latest snapshot…");
  const gcsPath = await getLatestSnapshotPath();

  if (!gcsPath) {
    return Response.json({ error: "No snapshots found in bucket" }, { status: 404 });
  }

  if (!gcsPath.endsWith(".sql.gz")) {
    return Response.json(
      { error: `Latest snapshot is a pg_dump archive (${gcsPath}). Use pg_restore manually.` },
      { status: 422 }
    );
  }

  // Derive DB name from snapshot filename, e.g. "restore-2026-03-23_07-17-12"
  const snapshotFile = gcsPath.split("/").pop()!.replace(".sql.gz", "");
  const body = await request.json().catch(() => ({}));
  const targetDb: string = body?.targetDb ?? `restore-${snapshotFile}`;

  const url = new URL(dbUrl);
  url.pathname = `/${targetDb}`;
  const targetUrl = url.toString();

  console.log(`[db-restore] Restoring ${gcsPath} → ${targetDb}`);

  try {
    await restoreDbSnapshot(gcsPath, targetUrl);
  } catch (err) {
    console.error("[db-restore] Failed:", err);
    return Response.json({ error: String(err) }, { status: 500 });
  }

  return Response.json({ success: true, gcsPath, targetDb });
}

export const POST = verifySignatureAppRouter(handler);
