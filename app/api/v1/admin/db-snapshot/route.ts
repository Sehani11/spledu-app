import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { takeDbSnapshot } from "@/services/db-snapshot.service";

async function handler() {
  try {
    const result = await takeDbSnapshot();
    return Response.json({ success: true, ...result });
  } catch (err) {
    console.error("[db-snapshot] Failed:", err);
    return Response.json({ error: String(err) }, { status: 500 });
  }
}

export const POST = verifySignatureAppRouter(handler);
