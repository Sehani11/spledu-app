import { prisma } from "@/lib/prisma";

/**
 * Soft Delete Utilities
 *
 * Global policy: records are never physically deleted unless explicitly
 * required for system-level cleanup. Instead, `deleted_at` is set to
 * the current timestamp. All standard queries must filter with
 * `deletedAt: null` to exclude soft-deleted records.
 */

/** Standard where clause to exclude soft-deleted records */
export const notDeleted = { deletedAt: null } as const;

/** Filter for only soft-deleted records */
const isDeleted = { deletedAt: { not: null } } as const;

// ─── Soft Delete (active → deleted) ─────────────────────────────────────────

/** Soft-delete a user by ID. Throws P2025 if not found or already deleted. */
export async function softDeleteUser(id: string) {
  return prisma.user.update({
    where: { id, ...notDeleted },
    data: { deletedAt: new Date() },
  });
}

/** Soft-delete a programme by ID. Throws P2025 if not found or already deleted. */
export async function softDeleteProgramme(id: string) {
  return prisma.programme.update({
    where: { id, ...notDeleted },
    data: { deletedAt: new Date() },
  });
}

// ─── Restore (deleted → active) ─────────────────────────────────────────────

/** Restore a soft-deleted user by ID. Throws P2025 if not found or not deleted. */
export async function restoreUser(id: string) {
  return prisma.user.update({
    where: { id, ...isDeleted },
    data: { deletedAt: null },
  });
}

/** Restore a soft-deleted programme by ID. Throws P2025 if not found or not deleted. */
export async function restoreProgramme(id: string) {
  return prisma.programme.update({
    where: { id, ...isDeleted },
    data: { deletedAt: null },
  });
}

// ─── Hard Delete (permanently remove soft-deleted records only) ─────────────

/** Permanently delete a soft-deleted user. Throws if record is active or not found. */
export async function hardDeleteUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw Object.assign(new Error("Record not found"), { code: "P2025" });
  if (!user.deletedAt) throw new Error("Cannot hard-delete an active record. Soft-delete it first.");
  return prisma.user.delete({ where: { id } });
}

/** Permanently delete a soft-deleted programme. Throws if record is active or not found. */
export async function hardDeleteProgramme(id: string) {
  const programme = await prisma.programme.findUnique({ where: { id } });
  if (!programme) throw Object.assign(new Error("Record not found"), { code: "P2025" });
  if (!programme.deletedAt) throw new Error("Cannot hard-delete an active record. Soft-delete it first.");
  return prisma.programme.delete({ where: { id } });
}
