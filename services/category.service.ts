import { prisma } from '@/lib/prisma'
import { notDeleted } from '@/lib/soft-delete'
import type { ProgrammeCategory } from '@/lib/generated/prisma/client'

export type { ProgrammeCategory }

export interface CategoryTreeNode {
  id: string
  title: string
  slug: string
  heading: string | null
  description: string | null
  parentId: string | null
  order: number
  isActive: boolean
  children: CategoryTreeNode[]
  programmes: {
    id: string
    title: string
    slug: string
    price: number
    deliveryTypes: string[]
    isActive: boolean
    order: number
  }[]
}

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

async function generateUniqueSlug(title: string, excludeId?: string): Promise<string> {
  const base = generateSlug(title)
  if (!base) throw new Error('Cannot generate slug from empty title')

  const existing = await prisma.programmeCategory.findMany({
    where: { slug: { startsWith: base }, ...notDeleted, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { slug: true },
  })
  const slugs = new Set(existing.map((c) => c.slug))
  if (!slugs.has(base)) return base

  let i = 2
  while (slugs.has(`${base}-${i}`)) i++
  return `${base}-${i}`
}

/** Build nested tree from flat list */
function buildTree(
  categories: (ProgrammeCategory & { programmes: { id: string; title: string; slug: string; price: number; deliveryTypes: string[]; isActive: boolean; order: number }[] })[],
  parentId: string | null = null,
): CategoryTreeNode[] {
  return categories
    .filter((c) => c.parentId === parentId)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
    .map((c) => ({
      id: c.id,
      title: c.title,
      slug: c.slug,
      heading: c.heading ?? null,
      description: c.description ?? null,
      parentId: c.parentId,
      order: c.order,
      isActive: c.isActive,
      programmes: c.programmes.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
      children: buildTree(categories, c.id),
    }))
}

/** Full tree for public navbar — only active categories and programmes */
export async function getPublicTree(): Promise<CategoryTreeNode[]> {
  const categories = await prisma.programmeCategory.findMany({
    where: { isActive: true, ...notDeleted },
    include: {
      programmes: {
        where: { isActive: true, price: { gt: 0 }, ...notDeleted, tutorAssignments: { some: { isActive: true, tutor: { ...notDeleted } } } },
        select: { id: true, title: true, slug: true, price: true, deliveryTypes: true, isActive: true, order: true },
      },
    },
  })
  return buildTree(categories)
}

/** Full tree for admin — all categories including inactive */
export async function getAdminTree(): Promise<CategoryTreeNode[]> {
  const categories = await prisma.programmeCategory.findMany({
    where: { ...notDeleted },
    include: {
      programmes: {
        where: { ...notDeleted },
        select: { id: true, title: true, slug: true, price: true, deliveryTypes: true, isActive: true, order: true },
      },
    },
  })
  return buildTree(categories)
}

/** Flat list of all categories (for dropdowns) */
export async function getAllFlat(): Promise<ProgrammeCategory[]> {
  return prisma.programmeCategory.findMany({
    where: { ...notDeleted },
    orderBy: [{ order: 'asc' }, { title: 'asc' }],
  })
}

export async function getById(id: string): Promise<ProgrammeCategory | null> {
  return prisma.programmeCategory.findUnique({ where: { id, ...notDeleted } })
}

export async function create(data: {
  title: string
  heading?: string | null
  description?: string | null
  parentId?: string | null
  order?: number
}) {
  const slug = await generateUniqueSlug(data.title)
  return prisma.programmeCategory.create({
    data: {
      title: data.title,
      slug,
      heading: data.heading ?? null,
      description: data.description ?? null,
      parentId: data.parentId ?? null,
      order: data.order ?? 0,
    },
  })
}

export async function update(id: string, data: {
  title?: string
  heading?: string | null
  description?: string | null
  parentId?: string | null
  order?: number
  isActive?: boolean
}) {
  const slug = data.title ? await generateUniqueSlug(data.title, id) : undefined
  return prisma.programmeCategory.update({
    where: { id, ...notDeleted },
    data: {
      ...(data.title ? { title: data.title, slug } : {}),
      ...(data.heading !== undefined ? { heading: data.heading } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
      ...(data.order !== undefined ? { order: data.order } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  })
}

export async function remove(id: string) {
  // Check if it has active children or programmes before deleting
  const [childCount, programmeCount] = await Promise.all([
    prisma.programmeCategory.count({ where: { parentId: id, ...notDeleted } }),
    prisma.programme.count({ where: { categoryId: id, ...notDeleted } }),
  ])
  if (childCount > 0) throw new Error('Cannot delete a category that has subcategories. Remove them first.')
  if (programmeCount > 0) throw new Error('Cannot delete a category that has programmes. Move or remove them first.')

  return prisma.programmeCategory.update({
    where: { id, ...notDeleted },
    data: { deletedAt: new Date() },
  })
}
