import { describe, expect, it } from "vitest";
import {
  DB_ROLES,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  isAdminRole,
  roleHasPermission,
} from "@/lib/constants/permissions";

describe("RBAC — roleHasPermission", () => {
  it("grants a learner their own permissions", () => {
    expect(roleHasPermission(DB_ROLES.LEARNER, PERMISSIONS.SESSION_REQUEST)).toBe(true);
    expect(roleHasPermission(DB_ROLES.LEARNER, PERMISSIONS.PAYMENT_VIEW)).toBe(true);
  });

  it("denies a learner admin/tutor-only permissions", () => {
    expect(roleHasPermission(DB_ROLES.LEARNER, PERMISSIONS.PAYMENT_MANAGE)).toBe(false);
    expect(roleHasPermission(DB_ROLES.LEARNER, PERMISSIONS.SESSION_TUTOR_MANAGE)).toBe(false);
    expect(roleHasPermission(DB_ROLES.LEARNER, PERMISSIONS.ADMIN_PANEL_ACCESS)).toBe(false);
  });

  it("a tutor inherits all learner permissions plus tutor ones", () => {
    // Inherited from learner
    expect(roleHasPermission(DB_ROLES.TUTOR, PERMISSIONS.SESSION_REQUEST)).toBe(true);
    // Tutor-specific
    expect(roleHasPermission(DB_ROLES.TUTOR, PERMISSIONS.SESSION_TUTOR_MANAGE)).toBe(true);
    expect(roleHasPermission(DB_ROLES.TUTOR, PERMISSIONS.TUTOR_AVAILABILITY_MANAGE)).toBe(true);
  });

  it("a tutor still cannot manage payments or access the admin panel", () => {
    expect(roleHasPermission(DB_ROLES.TUTOR, PERMISSIONS.PAYMENT_MANAGE)).toBe(false);
    expect(roleHasPermission(DB_ROLES.TUTOR, PERMISSIONS.ADMIN_PANEL_ACCESS)).toBe(false);
    expect(roleHasPermission(DB_ROLES.TUTOR, PERMISSIONS.SYSTEM_CONFIG_MANAGE)).toBe(false);
  });

  it("an admin has every permission", () => {
    for (const perm of Object.values(PERMISSIONS)) {
      expect(roleHasPermission(DB_ROLES.ADMIN, perm)).toBe(true);
    }
  });

  it("returns false for unknown / malformed roles", () => {
    expect(roleHasPermission("SUPERUSER", PERMISSIONS.DASHBOARD_VIEW)).toBe(false);
    expect(roleHasPermission("", PERMISSIONS.DASHBOARD_VIEW)).toBe(false);
  });
});

describe("RBAC — role hierarchy invariant", () => {
  it("LEARNER ⊆ TUTOR ⊆ ADMIN (no permission is lost going up)", () => {
    const learner = new Set(ROLE_PERMISSIONS[DB_ROLES.LEARNER]);
    const tutor = new Set(ROLE_PERMISSIONS[DB_ROLES.TUTOR]);
    const admin = new Set(ROLE_PERMISSIONS[DB_ROLES.ADMIN]);

    for (const p of learner) expect(tutor.has(p)).toBe(true);
    for (const p of tutor) expect(admin.has(p)).toBe(true);
  });

  it("admin role covers the entire permission catalogue", () => {
    expect(new Set(ROLE_PERMISSIONS[DB_ROLES.ADMIN]).size).toBe(
      Object.values(PERMISSIONS).length
    );
  });
});

describe("RBAC — helpers", () => {
  it("getPermissionsForRole returns the role's list, or [] for unknown", () => {
    expect(getPermissionsForRole(DB_ROLES.LEARNER)).toContain(PERMISSIONS.SESSION_REQUEST);
    expect(getPermissionsForRole("nope")).toEqual([]);
  });

  it("isAdminRole only matches ADMIN", () => {
    expect(isAdminRole(DB_ROLES.ADMIN)).toBe(true);
    expect(isAdminRole(DB_ROLES.TUTOR)).toBe(false);
    expect(isAdminRole(DB_ROLES.LEARNER)).toBe(false);
    expect(isAdminRole("admin")).toBe(false); // case-sensitive: UI role is not the DB role
  });
});
