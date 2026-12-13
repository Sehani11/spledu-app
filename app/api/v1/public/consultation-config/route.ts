import { NextRequest } from "next/server";
import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { prisma } from "@/lib/prisma";
import { getGeneralSessionFee } from "@/lib/constants/payment";

const KEYS = {
  ONE_ON_ONE_GBP: "general_session_hourly_rate",
  ONE_ON_ONE_LKR: "general_session_lk_hourly_rate",
  GROUP_GBP: "group_session_hourly_rate",
  GROUP_LKR: "group_session_lk_hourly_rate",
} as const;

function getCountry(request: NextRequest): string | null {
  return (
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    process.env.NEXT_PUBLIC_DEV_COUNTRY ||
    null
  );
}

export const GET = withErrorHandler(
  withRateLimit(async (request: NextRequest) => {
  const country = getCountry(request);
  const isLK = country === "LK";

  const records = await prisma.systemConfig.findMany({
    where: { key: { in: Object.values(KEYS) } },
  });
  const map = Object.fromEntries(records.map((r) => [r.key, parseFloat(r.value)]));

  // For LK users check LKR rate (fall back to GBP if LKR not configured)
  // For all others check GBP rate
  const oneOnOneRate = isLK
    ? (map[KEYS.ONE_ON_ONE_LKR] ?? map[KEYS.ONE_ON_ONE_GBP] ?? getGeneralSessionFee())
    : (map[KEYS.ONE_ON_ONE_GBP] ?? getGeneralSessionFee());

  const groupGbp = map[KEYS.GROUP_GBP] ?? null;
  const groupLkr = map[KEYS.GROUP_LKR] ?? null;
  const groupRate = isLK
    ? (groupLkr ?? groupGbp)
    : groupGbp;

  return successResponse({
    oneOnOneFree: oneOnOneRate === 0,
    groupFree: groupRate !== null && groupRate === 0,
  });
  })
);
