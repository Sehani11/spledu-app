"use server";

import { prisma } from "@/lib/prisma";

export type RestrictionConfig = {
  restrictEnabled: boolean;
  whitelistedIps: string[];
};

export async function getRestrictionConfig(): Promise<RestrictionConfig> {
  const configs = await prisma.systemConfig.findMany({
    where: { key: { in: ["restrict_enabled", "whitelist_ips"] } },
  });

  const restrictRow = configs.find((config) => config.key === "restrict_enabled");
  const whitelistRow = configs.find((config) => config.key === "whitelist_ips");

  let whitelistedIps: string[] = [];

  if (whitelistRow) {
    try {
      const parsed = JSON.parse(whitelistRow.value);
      if (Array.isArray(parsed)) {
        whitelistedIps = parsed.filter((value): value is string => typeof value === "string");
      }
    } catch {
      whitelistedIps = [];
    }
  }

  return {
    restrictEnabled: restrictRow?.value === "true",
    whitelistedIps,
  };
}