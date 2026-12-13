import { PrismaClient } from "@/lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL!;
  // DATABASE_POOL_MAX optionally caps the connection pool size. Unset in
  // production, so the pg adapter keeps its default pool size.
  const poolMax = process.env.DATABASE_POOL_MAX;
  const adapter = new PrismaPg({
    connectionString,
    ...(poolMax ? { max: Number(poolMax) } : {}),
  });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

// Invalidate cached client if it's missing expected model accessors
// (happens when `prisma generate` adds new models but the dev server is still running)
if (
  globalForPrisma.prisma &&
  !(globalForPrisma.prisma as unknown as Record<string, unknown>)["tutorAvailability"]
) {
  globalForPrisma.prisma = undefined;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
