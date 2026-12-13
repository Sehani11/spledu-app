/**
 * Centralized Permission Constants
 *
 * All permissions follow the `resource:action` naming convention.
 * Roles map to a static set of permissions — no DB join tables needed.
 */

// ─── Permission constants ────────────────────────────────────────────────────

export const PERMISSIONS = {
  // Dashboard
  DASHBOARD_VIEW: "dashboard:view",

  // Admin panel
  ADMIN_PANEL_ACCESS: "admin_panel:access",

  // Users
  USER_LIST: "user:list",
  USER_VIEW: "user:view",
  USER_UPDATE: "user:update",
  USER_DELETE: "user:delete",

  // Programmes
  PROGRAMME_VIEW: "programme:view",
  PROGRAMME_CREATE: "programme:create",
  PROGRAMME_UPDATE: "programme:update",
  PROGRAMME_DELETE: "programme:delete",
  PROGRAMME_LIST_ADMIN: "programme:list_admin",

  // Subscriptions
  SUBSCRIPTION_VIEW: "subscription:view",
  SUBSCRIPTION_MANAGE: "subscription:manage",

  // Payments
  PAYMENT_VIEW: "payment:view",
  PAYMENT_MANAGE: "payment:manage",

  // Content
  CONTENT_VIEW: "content:view",
  CONTENT_CREATE: "content:create",
  CONTENT_UPDATE: "content:update",

  // Assessments
  ASSESSMENT_MANAGE: "assessment:manage",

  // Profile (own)
  PROFILE_VIEW: "profile:view",
  PROFILE_UPDATE: "profile:update",

  // Sessions
  SESSION_REQUEST: "session:request",
  SESSION_VIEW_OWN: "session:view_own",
  SESSION_MANAGE: "session:manage",
  SESSION_TUTOR_MANAGE: "session:tutor_manage",

  // Tutor assignments
  TUTOR_ASSIGNMENT_MANAGE: "tutor_assignment:manage",

  // Tutor dashboard
  TUTOR_DASHBOARD_ACCESS: "tutor:dashboard_access",

  // Tutor availability
  TUTOR_AVAILABILITY_MANAGE: "tutor:availability_manage",

  // Enrollments
  ENROLLMENT_VIEW_OWN: "enrollment:view_own",
  ENROLLMENT_MANAGE: "enrollment:manage",

  // Bookings
  BOOKING_CREATE: "booking:create",

  // Courses (learner)
  COURSE_ENROLL: "course:enroll",
  COURSE_VIEW_OWN: "course:view_own",

  // Notifications
  NOTIFICATION_VIEW: "notification:view",

  // Soft delete management (super admin)
  SOFT_DELETE_VIEW: "soft_delete:view",
  SOFT_DELETE_RESTORE: "soft_delete:restore",
  SOFT_DELETE_HARD_DELETE: "soft_delete:hard_delete",

  // System configuration
  SYSTEM_CONFIG_MANAGE: "system_config:manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// ─── Database roles (must match Prisma UserRole enum) ────────────────────────

export const DB_ROLES = {
  ADMIN: "ADMIN",
  TUTOR: "TUTOR",
  LEARNER: "LEARNER",
} as const;

export type DbRole = (typeof DB_ROLES)[keyof typeof DB_ROLES];

// ─── UI roles (used in frontend components) ──────────────────────────────────

export const UI_ROLES = {
  ADMIN: "admin",
  TUTOR: "tutor",
  LEARNER: "learner",
} as const;

export type UiRole = (typeof UI_ROLES)[keyof typeof UI_ROLES];

// ─── DB role → UI role mapping ───────────────────────────────────────────────

export const DB_ROLE_TO_UI_ROLE: Record<DbRole, UiRole> = {
  [DB_ROLES.ADMIN]: UI_ROLES.ADMIN,
  [DB_ROLES.TUTOR]: UI_ROLES.TUTOR,
  [DB_ROLES.LEARNER]: UI_ROLES.LEARNER,
};

// ─── Role → Permissions mapping (single source of truth) ─────────────────────

const LEARNER_PERMISSIONS: Permission[] = [
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.PROFILE_VIEW,
  PERMISSIONS.PROFILE_UPDATE,
  PERMISSIONS.PROGRAMME_VIEW,
  PERMISSIONS.PAYMENT_VIEW,
  PERMISSIONS.COURSE_ENROLL,
  PERMISSIONS.COURSE_VIEW_OWN,
  PERMISSIONS.SESSION_REQUEST,
  PERMISSIONS.SESSION_VIEW_OWN,
  PERMISSIONS.NOTIFICATION_VIEW,
  PERMISSIONS.ENROLLMENT_VIEW_OWN,
  PERMISSIONS.BOOKING_CREATE,
];

const TUTOR_PERMISSIONS: Permission[] = [
  ...LEARNER_PERMISSIONS,
  PERMISSIONS.CONTENT_VIEW,
  PERMISSIONS.CONTENT_CREATE,
  PERMISSIONS.CONTENT_UPDATE,
  PERMISSIONS.SESSION_TUTOR_MANAGE,
  PERMISSIONS.TUTOR_DASHBOARD_ACCESS,
  PERMISSIONS.TUTOR_AVAILABILITY_MANAGE,
];

const SUPER_ADMIN_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS: Record<DbRole, Permission[]> = {
  [DB_ROLES.LEARNER]: LEARNER_PERMISSIONS,
  [DB_ROLES.TUTOR]: TUTOR_PERMISSIONS,
  [DB_ROLES.ADMIN]: SUPER_ADMIN_PERMISSIONS,
};

// ─── Helper: check if a DB role has a specific permission ────────────────────

export function roleHasPermission(
  role: string,
  permission: Permission
): boolean {
  const permissions = ROLE_PERMISSIONS[role as DbRole];
  if (!permissions) return false;
  return permissions.includes(permission);
}

// ─── Helper: get all permissions for a DB role ───────────────────────────────

export function getPermissionsForRole(role: string): Permission[] {
  return ROLE_PERMISSIONS[role as DbRole] ?? [];
}

// ─── Helper: check if a DB role is an admin role ─────────────────────────────

export function isAdminRole(role: string): boolean {
  return role === DB_ROLES.ADMIN;
}
