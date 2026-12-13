"use client";

import type { ReactNode } from "react";
import { useSession } from "@/providers/AuthProvider";
import type { Permission } from "@/lib/constants/permissions";

interface WithPermissionProps {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Renders children only if the current user has the specified permission.
 * If no fallback is provided, renders nothing when permission is missing.
 */
export const WithPermission = ({
  permission,
  children,
  fallback = null,
}: WithPermissionProps) => {
  const { hasPermission } = useSession();

  if (!hasPermission(permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};
