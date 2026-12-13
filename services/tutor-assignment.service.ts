import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";

export async function assignTutorToProgramme(
  tutorId: string,
  programmeId: string,
  assignedBy: string
) {
  // Verify the user is a TUTOR
  const tutor = await prisma.user.findUnique({
    where: { id: tutorId, ...notDeleted },
    select: { id: true, role: true },
  });

  if (!tutor) {
    throw Object.assign(new Error("Tutor not found"), { code: "P2025" });
  }

  if (tutor.role !== "TUTOR") {
    throw new Error("User is not a tutor");
  }

  // Verify the programme exists
  const programme = await prisma.programme.findUnique({
    where: { id: programmeId, ...notDeleted },
    select: { id: true },
  });

  if (!programme) {
    throw Object.assign(new Error("Programme not found"), { code: "P2025" });
  }

  // Upsert: if assignment exists but is inactive, reactivate it
  return prisma.tutorProgrammeAssignment.upsert({
    where: {
      tutorId_programmeId: { tutorId, programmeId },
    },
    create: {
      tutorId,
      programmeId,
      assignedBy,
    },
    update: {
      isActive: true,
      assignedBy,
    },
    include: {
      tutor: { select: { id: true, fullName: true, email: true, profilePhotoUrl: true } },
      programme: { select: { id: true, title: true, slug: true } },
    },
  });
}

export async function unassignTutorFromProgramme(assignmentId: string) {
  const assignment = await prisma.tutorProgrammeAssignment.findUnique({
    where: { id: assignmentId },
  });

  if (!assignment) {
    throw Object.assign(new Error("Assignment not found"), { code: "P2025" });
  }

  return prisma.tutorProgrammeAssignment.update({
    where: { id: assignmentId },
    data: { isActive: false },
    include: {
      tutor: { select: { id: true, fullName: true, email: true } },
      programme: { select: { id: true, title: true } },
    },
  });
}

export async function toggleAssignmentStatus(assignmentId: string) {
  const assignment = await prisma.tutorProgrammeAssignment.findUnique({
    where: { id: assignmentId },
  });

  if (!assignment) {
    throw Object.assign(new Error("Assignment not found"), { code: "P2025" });
  }

  return prisma.tutorProgrammeAssignment.update({
    where: { id: assignmentId },
    data: { isActive: !assignment.isActive },
    include: {
      tutor: { select: { id: true, fullName: true, email: true, profilePhotoUrl: true } },
      programme: { select: { id: true, title: true, slug: true } },
    },
  });
}

export async function deleteAssignment(assignmentId: string) {
  const assignment = await prisma.tutorProgrammeAssignment.findUnique({
    where: { id: assignmentId },
  });

  if (!assignment) {
    throw Object.assign(new Error("Assignment not found"), { code: "P2025" });
  }

  return prisma.tutorProgrammeAssignment.delete({
    where: { id: assignmentId },
  });
}

export async function getActiveTutorsForProgramme(programmeId: string) {
  const assignments = await prisma.tutorProgrammeAssignment.findMany({
    where: {
      programmeId,
      isActive: true,
      tutor: { ...notDeleted },
    },
    include: {
      tutor: {
        select: {
          id: true,
          fullName: true,
          email: true,
          profilePhotoUrl: true,
        },
      },
    },
    orderBy: { assignedAt: "asc" },
  });

  return assignments.map((a) => a.tutor);
}

export async function getProgrammesForTutor(tutorId: string) {
  const assignments = await prisma.tutorProgrammeAssignment.findMany({
    where: {
      tutorId,
      isActive: true,
      programme: { ...notDeleted },
    },
    include: {
      programme: {
        select: {
          id: true,
          title: true,
          slug: true,
          category: true,
          level: true,
        },
      },
    },
    orderBy: { assignedAt: "asc" },
  });

  return assignments.map((a) => a.programme);
}

export async function getAllTutors() {
  return prisma.user.findMany({
    where: {
      role: "TUTOR",
      ...notDeleted,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      profilePhotoUrl: true,
      tutorAssignments: {
        where: { isActive: true },
        select: { programmeId: true },
      },
    },
    orderBy: { fullName: "asc" },
  });
}

export async function getAssignments(filters?: {
  programmeId?: string;
  tutorId?: string;
  isActive?: boolean;
  search?: string;
  sortOrder?: 'asc' | 'desc';
}) {
  const where: any = {
    ...(filters?.programmeId ? { programmeId: filters.programmeId } : {}),
    ...(filters?.tutorId ? { tutorId: filters.tutorId } : {}),
    ...(filters?.isActive !== undefined ? { isActive: filters.isActive } : {}),
    tutor: { ...notDeleted },
    programme: { ...notDeleted },
  };

  if (filters?.search) {
    where.OR = [
      { tutor: { fullName: { contains: filters.search, mode: "insensitive" } } },
      { tutor: { email: { contains: filters.search, mode: "insensitive" } } },
      { programme: { title: { contains: filters.search, mode: "insensitive" } } },
    ];
  }

  const sortOrder = filters?.sortOrder ?? 'desc';

  return prisma.tutorProgrammeAssignment.findMany({
    where,
    include: {
      tutor: {
        select: {
          id: true,
          fullName: true,
          email: true,
          profilePhotoUrl: true,
        },
      },
      programme: {
        select: {
          id: true,
          title: true,
          slug: true,
          category: true,
        },
      },
    },
    orderBy: { assignedAt: sortOrder },
  });
}
