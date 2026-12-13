import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/prisma";
import { getGeneralSessionFee, getGeneralSessionLKFee } from "@/lib/constants/payment";

const KEYS = {
  GBP: "general_session_hourly_rate",
  LKR: "general_session_lk_hourly_rate",
  GROUP_GBP: "group_session_hourly_rate",
  GROUP_LKR: "group_session_lk_hourly_rate",
  GROUP_MAX_PARTICIPANTS: "general_group_max_participants",
} as const;

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async () => {
        const records = await prisma.systemConfig.findMany({
          where: { key: { in: Object.values(KEYS) } },
        });
        const map = Object.fromEntries(records.map((r) => [r.key, parseFloat(r.value)]));
        return successResponse({
          gbpRate: map[KEYS.GBP] ?? getGeneralSessionFee(),
          lkrRate: map[KEYS.LKR] ?? getGeneralSessionLKFee(),
          groupGbpRate: map[KEYS.GROUP_GBP] ?? null,
          groupLkrRate: map[KEYS.GROUP_LKR] ?? null,
          generalGroupMaxParticipants: map[KEYS.GROUP_MAX_PARTICIPANTS]
            ? Math.round(map[KEYS.GROUP_MAX_PARTICIPANTS])
            : null,
        });
      },
      { permission: PERMISSIONS.SESSION_REQUEST }
    )
  )
);
