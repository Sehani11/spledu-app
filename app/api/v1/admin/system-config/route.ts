import { withErrorHandler } from "@/lib/api/with-error-handler";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { DB_ROLES } from "@/lib/constants/permissions";
import { ErrorCode } from "@/lib/api/error-codes";
import { prisma } from "@/lib/prisma";
import type { NextRequest } from "next/server";

// Keys managed by this endpoint
const ALLOWED_KEYS = ["restrict_enabled", "whitelist_ips"] as const;
type ConfigKey = (typeof ALLOWED_KEYS)[number];

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async () => {
        const rows = await prisma.systemConfig.findMany({
          where: { key: { in: [...ALLOWED_KEYS] } },
        });

        const config: Record<string, string> = {};
        for (const row of rows) {
          config[row.key] = row.value;
        }

        return successResponse({
          restrict_enabled: config["restrict_enabled"] ?? "false",
          whitelist_ips: config["whitelist_ips"] ?? "[]",
        });
      },
      { roles: [DB_ROLES.ADMIN] }
    )
  )
);

export const PUT = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request: NextRequest) => {
        const body = await request.json();

        if (typeof body !== "object" || body === null) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid request body",
            "Request body must be a JSON object.",
            400
          );
        }

        const updates: { key: ConfigKey; value: string }[] = [];

        if ("restrict_enabled" in body) {
          const val = body.restrict_enabled;
          if (val !== "true" && val !== "false") {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "Invalid restrict_enabled value",
              "restrict_enabled must be 'true' or 'false'.",
              400
            );
          }
          updates.push({ key: "restrict_enabled", value: val });
        }

        if ("whitelist_ips" in body) {
          const val = body.whitelist_ips;
          if (typeof val !== "string") {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "Invalid whitelist_ips value",
              "whitelist_ips must be a JSON-stringified array.",
              400
            );
          }
          try {
            const parsed = JSON.parse(val);
            if (!Array.isArray(parsed)) throw new Error("Not an array");
          } catch {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "Invalid whitelist_ips format",
              "whitelist_ips must be a JSON-stringified array of IP strings.",
              400
            );
          }
          updates.push({ key: "whitelist_ips", value: val });
        }

        if (updates.length === 0) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "No valid keys to update",
            "Provide at least one of: restrict_enabled, whitelist_ips.",
            400
          );
        }

        await Promise.all(
          updates.map(({ key, value }) =>
            prisma.systemConfig.upsert({
              where: { key },
              update: { value },
              create: { key, value },
            })
          )
        );

        return successResponse({ updated: updates.map((u) => u.key) });
      },
      { roles: [DB_ROLES.ADMIN] }
    )
  )
);
