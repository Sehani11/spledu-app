import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { createSlot, getAllSlots, getPaginatedSlots } from "@/services/session-slot.service";
import { createSlotSchema } from "@/lib/validations/session";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const { searchParams } = new URL(request.url);
        const pageParam = searchParams.get("page");

        // Paginated mode (admin table) — returns one page + totals, like /admin/payments.
        if (pageParam) {
          const page = parseInt(pageParam, 10) || 1;
          const pageSize = parseInt(searchParams.get("pageSize") ?? "10", 10) || 10;
          const search = searchParams.get("search") ?? undefined;
          const sortOrder = (searchParams.get("sortOrder") as "asc" | "desc") ?? undefined;
          const result = await getPaginatedSlots({ page, pageSize, search, sortOrder });
          return successResponse(result, 200);
        }

        // Full list (used by the create-slot form for conflict detection).
        const slots = await getAllSlots();
        return successResponse(
          {
            items: slots,
            pagination: {
              total: slots.length,
              page: 1,
              pageSize: slots.length || 1,
              pageCount: 1,
            },
          },
          200
        );
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const body = await request.json();
        const parsed = createSlotSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Please check your input and try again.",
            400
          );
        }

        const slot = await createSlot({
          date: new Date(parsed.data.date),
          startTime: parsed.data.startTime,
          endTime: parsed.data.endTime,
          sessionType: parsed.data.sessionType,
        });

        return successResponse(slot, 201);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
