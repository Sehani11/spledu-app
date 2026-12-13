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
      { permission: PERMISSIONS.PROGRAMME_LIST_ADMIN }
    )
  )
);

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const { gbpRate, lkrRate, groupGbpRate, groupLkrRate, generalGroupMaxParticipants } = await request.json();
        const updates: Array<{ key: string; value: string }> = [];
        if (gbpRate != null) updates.push({ key: KEYS.GBP, value: String(gbpRate) });
        if (lkrRate != null) updates.push({ key: KEYS.LKR, value: String(lkrRate) });
        if (groupGbpRate != null) updates.push({ key: KEYS.GROUP_GBP, value: String(groupGbpRate) });
        if (groupLkrRate != null) updates.push({ key: KEYS.GROUP_LKR, value: String(groupLkrRate) });
        if (generalGroupMaxParticipants != null) updates.push({ key: KEYS.GROUP_MAX_PARTICIPANTS, value: String(generalGroupMaxParticipants) });

        await Promise.all(
          updates.map(({ key, value }) =>
            prisma.systemConfig.upsert({
              where: { key },
              update: { value },
              create: { key, value },
            })
          )
        );
        return successResponse({ gbpRate, lkrRate, groupGbpRate, groupLkrRate, generalGroupMaxParticipants });
      },
      { permission: PERMISSIONS.PROGRAMME_LIST_ADMIN }
    )
  )
);
