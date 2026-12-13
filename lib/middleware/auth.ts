import { createClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import {
  DB_ROLES,
  roleHasPermission,
  type DbRole,
  type Permission,
} from "@/lib/constants/permissions";
import { getUserByAuthId } from "@/services/user.service";
import type { NextRequest } from "next/server";

const VALID_DB_ROLES = new Set<string>(Object.values(DB_ROLES));

export interface AuthUser {
  id: string;
  email: string;
  role: DbRole;
}

export type AuthenticatedHandler = (
  request: NextRequest,
  context: { params: Promise<Record<string, string>> },
  user: AuthUser
) => Promise<Response>;

interface AuthOptions {
  /** Legacy: restrict to specific DB roles (e.g., ['ADMIN']) */
  roles?: string[];
  /** Preferred: require a specific permission (checked against role→permission map) */
  permission?: Permission;
}

export function withAuth(handler: AuthenticatedHandler, options?: AuthOptions) {
  return async (
    request: NextRequest,
    context: { params: Promise<Record<string, string>> }
  ) => {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return errorResponse(
        ErrorCode.UNAUTHORIZED,
        "No valid session token found",
        "Please sign in to access this resource.",
        401
      );
    }

    const rawRole = ((user.user_metadata?.role as string) || DB_ROLES.LEARNER).toUpperCase();
    const role: DbRole = VALID_DB_ROLES.has(rawRole)
      ? (rawRole as DbRole)
      : DB_ROLES.LEARNER;

    if (!VALID_DB_ROLES.has(rawRole)) {
      console.warn(`[Auth] Unknown role "${user.user_metadata?.role}" for user ${user.id}, defaulting to LEARNER`);
    }

    // Check role-based restriction (legacy approach, still supported)
    if (options?.roles && !options.roles.includes(role)) {
      return errorResponse(
        ErrorCode.FORBIDDEN,
        "Insufficient permissions",
        "You do not have permission to access this resource.",
        403
      );
    }

    // Check permission-based restriction (preferred approach)
    if (options?.permission && !roleHasPermission(role, options.permission)) {
      return errorResponse(
        ErrorCode.FORBIDDEN,
        "Insufficient permissions",
        "You do not have permission to access this resource.",
        403
      );
    }

    // Look up DB user to get the DB primary key (users.id), which is required
    // for FK references (e.g. sessions.user_id). The Supabase Auth UUID is stored
    // in users.auth_id — it is NOT the same as users.id.
    const dbUser = await getUserByAuthId(user.id);
    if (!dbUser) {
      return errorResponse(
        ErrorCode.UNAUTHORIZED,
        "User not found",
        "Your account could not be found. Please contact support.",
        401
      );
    }

    const authUser: AuthUser = {
      id: dbUser.id,
      email: dbUser.email,
      role,
    };

    return handler(request, context, authUser);
  };
}
