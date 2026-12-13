import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS, DB_ROLE_TO_UI_ROLE } from "@/lib/constants/permissions";
import { getAllUsers } from "@/services/user.service";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const { searchParams } = new URL(request.url);
        const page = parseInt(searchParams.get("page") ?? "1", 10) || 1;
        const pageSize = parseInt(searchParams.get("pageSize") ?? "10", 10) || 10;
        const search = searchParams.get("search") ?? undefined;
        const role = searchParams.get("role") ?? undefined;
        const sortOrderParam = searchParams.get("sortOrder");
        const sortOrder = sortOrderParam === "asc" ? "asc" : "desc";

        const { users, pagination } = await getAllUsers({ search, role, page, pageSize, includeDeactivated: true, sortOrder });

        return successResponse({
          items: users.map((u) => ({
            id: u.id,
            name: u.fullName,
            email: u.email,
            role: DB_ROLE_TO_UI_ROLE[u.role] ?? "learner",
            status: u.isActive ? ("active" as const) : ("deactivated" as const),
            joinedAt: u.createdAt.toISOString(),
            subscription: null,
            avatar: u.fullName
              .split(" ")
              .map((n) => n[0])
              .join("")
              .toUpperCase()
              .slice(0, 2),
          })),
          pagination,
        });
      },
      { permission: PERMISSIONS.USER_LIST }
    )
  )
);
