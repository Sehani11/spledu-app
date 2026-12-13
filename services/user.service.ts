import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import type { Prisma, User as PrismaUser, UserRole } from "@/lib/generated/prisma/client";

export async function createUser(data: {
  authId: string;
  email: string;
  fullName: string;
  phone?: string;
  countryCode?: string;
  role?: UserRole;
}): Promise<PrismaUser> {
  return prisma.user.create({
    data: {
      authId: data.authId,
      email: data.email,
      fullName: data.fullName,
      phone: data.phone,
      countryCode: data.countryCode,
      role: data.role ?? "LEARNER",
    },
  });
}

export async function getUserByAuthId(authId: string): Promise<PrismaUser | null> {
  return prisma.user.findUnique({ where: { authId, isActive: true, ...notDeleted } });
}

export async function getUserByAuthIdIncludingDeleted(authId: string): Promise<PrismaUser | null> {
  return prisma.user.findUnique({ where: { authId } });
}

export async function getUserById(id: string): Promise<PrismaUser | null> {
  return prisma.user.findUnique({ where: { id, ...notDeleted } });
}

export async function getUserByIdIncludingDeleted(id: string): Promise<PrismaUser | null> {
  return prisma.user.findUnique({ where: { id } });
}

export async function getUserByEmail(
  email: string
): Promise<PrismaUser | null> {
  return prisma.user.findUnique({ where: { email, ...notDeleted } });
}

const UI_TO_DB_ROLE: Record<string, UserRole> = {
  admin: "ADMIN",
  tutor: "TUTOR",
  learner: "LEARNER",
};

export async function getAllUsers(opts?: {
  search?: string;
  role?: string;
  page?: number;
  pageSize?: number;
  includeDeactivated?: boolean;
  sortOrder?: 'asc' | 'desc';
}): Promise<{
  users: PrismaUser[];
  pagination: { total: number; page: number; pageSize: number; pageCount: number };
}> {
  const page = Math.max(1, opts?.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts?.pageSize ?? 10));
  const skip = (page - 1) * pageSize;

  const where: Prisma.UserWhereInput = opts?.includeDeactivated
    ? { ...notDeleted }
    : { isActive: true, ...notDeleted };

  if (opts?.role && opts.role !== "all" && UI_TO_DB_ROLE[opts.role]) {
    where.role = UI_TO_DB_ROLE[opts.role];
  }
  if (opts?.search) {
    where.OR = [
      { fullName: { contains: opts.search, mode: "insensitive" } },
      { email: { contains: opts.search, mode: "insensitive" } },
    ];
  }

  const sortOrder = opts?.sortOrder ?? "desc";

  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { createdAt: sortOrder }, skip, take: pageSize }),
    prisma.user.count({ where }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { users, pagination: { total, page, pageSize, pageCount } };
}

export async function getUserProfile(id: string): Promise<{
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  profilePhotoUrl: string | null;
  role: UserRole;
  createdAt: Date;
} | null> {
  return prisma.user.findUnique({
    where: { id, ...notDeleted },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      profilePhotoUrl: true,
      role: true,
      createdAt: true,
    },
  });
}

export async function updateUser(
  id: string,
  data: {
    fullName?: string;
    phone?: string | null;
    profilePhotoUrl?: string | null;
  }
): Promise<PrismaUser> {
  return prisma.user.update({
    where: { id, ...notDeleted },
    data,
  });
}

export async function updateUserByAdmin(
  id: string,
  data: { fullName?: string; role?: UserRole; authId?: string }
): Promise<PrismaUser> {
  return prisma.user.update({
    where: { id, ...notDeleted },
    data,
  });
}

export function formatUserResponse(user: PrismaUser) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    profilePhotoUrl: user.profilePhotoUrl,
    role: user.role,
    createdAt: user.createdAt,
  };
}
