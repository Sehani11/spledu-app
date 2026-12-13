import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed.ts",
  },
  datasource: {
    // Use DIRECT_URL (non-pooled, port 5432) for migrations
    // PrismaClient at runtime uses DATABASE_URL (pooled) separately
    url: process.env["DIRECT_URL"] || process.env["DATABASE_URL"] || "",
  },
});
