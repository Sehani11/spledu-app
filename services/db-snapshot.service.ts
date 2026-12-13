import { exec } from "child_process";
import { promisify } from "util";
import { gzip, gunzip } from "zlib";
import { Client } from "pg";
import { prisma } from "@/lib/prisma";
import { getGCSClient, GCS_BUCKET_NAME } from "@/lib/gcs/client";

const execAsync = promisify(exec);
const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

export interface DbSnapshotResult {
  gcsPath: string;
  bucket: string;
  sizeKb: number;
  timestamp: string;
  tables: number;
  rows: number;
}

// ─── SQL literal helpers ──────────────────────────────────────────────────────

function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  if (value instanceof Date) return `'${value.toISOString()}'`;
  if (Buffer.isBuffer(value)) return `'\\x${value.toString("hex")}'`;
  if (Array.isArray(value)) {
    // PostgreSQL array literal: '{elem1,elem2}' with double-quoted strings
    const elements = value
      .map((el) =>
        el === null || el === undefined
          ? "NULL"
          : `"${String(el).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
      )
      .join(",");
    return `'{${elements}}'`;
  }
  if (typeof value === "object")
    return `'${JSON.stringify(value).replace(/'/g, "''")}'`;
  return `'${String(value).replace(/'/g, "''")}'`;
}

// ─── FK-ordered table list ────────────────────────────────────────────────────

async function getTablesInFkOrder(): Promise<string[]> {
  // All public non-internal tables
  const allTables = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name NOT LIKE '!_%' ESCAPE '!'
    ORDER BY table_name
  `;

  // FK parent→child edges
  const fkEdges = await prisma.$queryRaw<{ child: string; parent: string }[]>`
    SELECT
      child_class.relname AS child,
      parent_class.relname AS parent
    FROM pg_constraint c
    JOIN pg_class child_class  ON c.conrelid  = child_class.oid
    JOIN pg_class parent_class ON c.confrelid = parent_class.oid
    WHERE c.contype = 'f'
      AND child_class.relnamespace  = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
      AND parent_class.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
  `;

  // Kahn's topological sort (parents before children)
  const tables = allTables.map((r) => r.table_name);
  const deps = new Map<string, Set<string>>(tables.map((t) => [t, new Set()]));

  for (const { child, parent } of fkEdges) {
    if (deps.has(child) && deps.has(parent) && child !== parent) {
      deps.get(child)!.add(parent);
    }
  }

  const result: string[] = [];
  const remaining = new Set(tables);

  while (remaining.size > 0) {
    // Pick any table whose dependencies are all already in result
    const ready = [...remaining].filter((t) =>
      [...(deps.get(t) ?? [])].every((dep) => !remaining.has(dep))
    );
    if (ready.length === 0) {
      // Circular FK — just append remaining in original order
      result.push(...remaining);
      break;
    }
    for (const t of ready) {
      result.push(t);
      remaining.delete(t);
    }
  }

  return result;
}

// ─── Dump via Prisma ──────────────────────────────────────────────────────────

async function dumpWithPrisma(): Promise<{ sql: string; tables: number; rows: number }> {
  const orderedTables = await getTablesInFkOrder();

  const lines: string[] = [
    `-- SPL Education DB Snapshot (plain SQL — restore with psql or pgAdmin Query Tool)`,
    `-- Generated: ${new Date().toISOString()}`,
    `-- Restore:   psql -h <host> -U <user> -d <db> -f <file>.sql`,
    "",
    "BEGIN;",
    "",
  ];

  let totalRows = 0;

  for (const table_name of orderedTables) {
    const data = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT * FROM "${table_name}"`
    );

    lines.push(`-- ─── ${table_name} (${data.length} rows) ───`);

    if (data.length === 0) {
      lines.push("");
      continue;
    }

    const columns = Object.keys(data[0]).map((c) => `"${c}"`).join(", ");

    for (const row of data) {
      const values = Object.values(row).map(sqlLiteral).join(", ");
      lines.push(
        `INSERT INTO "${table_name}" (${columns}) VALUES (${values}) ON CONFLICT DO NOTHING;`
      );
    }

    lines.push("");
    totalRows += data.length;
  }

  lines.push("COMMIT;");

  return { sql: lines.join("\n"), tables: orderedTables.length, rows: totalRows };
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function takeDbSnapshot(): Promise<DbSnapshotResult> {
  const timestamp = new Date()
    .toISOString()
    .replace("T", "_")
    .replace(/:/g, "-")
    .replace(/\..+/, "");

  console.log(`[db-snapshot] Generating SQL dump via Prisma…`);
  const { sql, tables, rows } = await dumpWithPrisma();
  const fileBuffer = await gzipAsync(Buffer.from(sql, "utf8"));
  const gcsPath = `db-snapshot/${timestamp}.sql.gz`;

  console.log(`[db-snapshot] SQL dump complete — ${tables} tables, ${rows} rows`);
  console.log(`[db-snapshot] Uploading to gs://${GCS_BUCKET_NAME}/${gcsPath}…`);

  const storage = getGCSClient();
  await storage.bucket(GCS_BUCKET_NAME).file(gcsPath).save(fileBuffer, {
    contentType: "application/gzip",
    metadata: {
      contentDisposition: `attachment; filename="${gcsPath.split("/").pop()}"`,
    },
  });

  console.log(`[db-snapshot] Done → gs://${GCS_BUCKET_NAME}/${gcsPath}`);

  return {
    gcsPath,
    bucket: GCS_BUCKET_NAME,
    sizeKb: Math.round(fileBuffer.length / 1024),
    timestamp,
    tables,
    rows,
  };
}

// ─── Prune old snapshots ──────────────────────────────────────────────────────

export interface PruneSnapshotResult {
  kept: number;
  deleted: number;
  deletedFiles: string[];
}

export async function pruneOldSnapshots(keep = 14): Promise<PruneSnapshotResult> {
  const storage = getGCSClient();
  const [files] = await storage.bucket(GCS_BUCKET_NAME).getFiles({ prefix: "db-snapshot/" });

  const snapshots = files
    .map((f) => f.name)
    .filter((name) => name.endsWith(".sql.gz"))
    .sort(); // ISO timestamp names → lexicographic = chronological order (oldest first)

  const toDelete = snapshots.slice(0, Math.max(0, snapshots.length - keep));

  for (const name of toDelete) {
    await storage.bucket(GCS_BUCKET_NAME).file(name).delete();
    console.log(`[db-snapshot] Pruned old snapshot: ${name}`);
  }

  return {
    kept: snapshots.length - toDelete.length,
    deleted: toDelete.length,
    deletedFiles: toDelete,
  };
}

// ─── Latest snapshot lookup ───────────────────────────────────────────────────

export async function getLatestSnapshotPath(): Promise<string | null> {
  const storage = getGCSClient();
  const [files] = await storage.bucket(GCS_BUCKET_NAME).getFiles({ prefix: "db-snapshot/" });

  const snapshots = files
    .map((f) => f.name)
    .filter((name) => name.endsWith(".sql.gz"))
    .sort(); // ISO timestamp names sort lexicographically = chronologically

  return snapshots.at(-1) ?? null;
}

// ─── Restore ──────────────────────────────────────────────────────────────────

async function recreateDatabase(targetDbUrl: string): Promise<void> {
  const url = new URL(targetDbUrl);
  const dbName = url.pathname.replace(/^\//, "");

  const adminUrl = new URL(targetDbUrl);
  adminUrl.pathname = "/postgres";

  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    await admin.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [dbName]
    );
    await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`);
    await admin.query(`CREATE DATABASE "${dbName}"`);
    console.log(`[db-restore] Database "${dbName}" recreated (clean slate).`);
  } finally {
    await admin.end();
  }
}

export async function restoreDbSnapshot(gcsPath: string, targetDbUrl: string): Promise<void> {
  await recreateDatabase(targetDbUrl);

  console.log(`[db-restore] Running prisma db push on target DB…`);
  const { stdout, stderr } = await execAsync("npx prisma db push --accept-data-loss", {
    env: { ...process.env, DATABASE_URL: targetDbUrl, DIRECT_URL: targetDbUrl },
  });
  if (stdout) console.log("[db-restore] db push:", stdout.trim());
  if (stderr) console.warn("[db-restore] db push stderr:", stderr.trim());

  console.log(`[db-restore] Downloading gs://${GCS_BUCKET_NAME}/${gcsPath}…`);
  const storage = getGCSClient();
  const [compressed] = await storage.bucket(GCS_BUCKET_NAME).file(gcsPath).download();

  console.log(`[db-restore] Decompressing…`);
  const rawSql = (await gunzipAsync(compressed)).toString("utf8");

  // Strip INSERT statements targeting internal tables that may exist in older snapshots
  const sql = rawSql
    .split("\n")
    .filter((line) => !/^INSERT INTO "_[^"]*"/.test(line))
    .join("\n");

  console.log(`[db-restore] Connecting to target DB…`);
  const client = new Client({ connectionString: targetDbUrl });
  await client.connect();
  try {
    console.log(`[db-restore] Executing SQL…`);
    await client.query(sql);
    console.log(`[db-restore] Restore complete.`);
  } finally {
    await client.end();
  }
}
