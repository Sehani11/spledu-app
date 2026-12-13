import { z } from "zod";

import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getAllSessions, createSessionRequest, getSessionDateTimeUTC } from "@/services/session.service";
import { getUserById } from "@/services/user.service";
import type { SessionStatus, SessionType } from "@/lib/generated/prisma/client";

const VALID_STATUSES = ["PENDING", "APPROVED", "REJECTED", "COMPLETED"];

const adminCreateSessionSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
  preferredDate: z.string().min(1, "Date is required"),
  preferredTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Invalid time format (use HH:mm)"),
  sessionType: z.enum(["ONE_ON_ONE", "GROUP"]),
  sessionCategory: z.enum(["PROGRAM", "GENERAL"]).default("GENERAL"),
  programmeId: z.string().uuid().optional().nullable(),
  slotId: z.string().uuid().optional().nullable(),
  tutorId: z.string().uuid().optional().nullable(),
  hoursBooked: z.number().positive().optional().nullable(),
  notes: z.string().max(1000).trim().optional().nullable(),
});

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, _user) => {
        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");
        const page = parseInt(searchParams.get("page") ?? "1", 10) || 1;
        const pageSize = parseInt(searchParams.get("pageSize") ?? "10", 10) || 10;

        const adminOnly = searchParams.get("adminOnly") === "true";
        const sortOrderParam = searchParams.get("sortOrder");
        const sortOrder = sortOrderParam === "asc" ? "asc" : "desc";
        const search = searchParams.get("search") ?? undefined;

        const filters: { status?: SessionStatus; adminOnly?: boolean; sortOrder?: 'asc' | 'desc'; search?: string } = { adminOnly, sortOrder, search };
        if (statusParam && VALID_STATUSES.includes(statusParam)) {
          filters.status = statusParam as SessionStatus;
        }

        const { sessions, pagination } = await getAllSessions(filters, { page, pageSize });
        return successResponse({ items: sessions, pagination });
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, _user) => {
        const body = await request.json();
        const parsed = adminCreateSessionSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Validation failed",
            parsed.error.errors[0]?.message ?? "Invalid input",
            400
          );
        }

        const {
          userId,
          preferredDate,
          preferredTime,
          sessionType,
          sessionCategory,
          programmeId,
          slotId,
          tutorId,
          hoursBooked,
          notes,
        } = parsed.data;

        const user = await getUserById(userId);
        if (!user) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "User not found",
            "The selected user does not exist.",
            404
          );
        }

        const parsedDate = new Date(preferredDate);
        if (isNaN(parsedDate.getTime())) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid date",
            "Please provide a valid date.",
            400
          );
        }

        const preferredDateUTC = getSessionDateTimeUTC(parsedDate, preferredTime);

        const session = await createSessionRequest(userId, {
          sessionType: sessionType as SessionType,
          preferredDate: preferredDateUTC,
          preferredTime,
          notes: notes ?? null,
          slotId: slotId ?? null,
          programmeId: programmeId ?? null,
          sessionCategory,
          hoursBooked: hoursBooked ?? null,
          preferredTutorId: tutorId ?? null,
          initialStatus: tutorId ? "TUTOR_REVIEW" : "PENDING",
        });

        return successResponse(session, 201);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
