'use client'

import { useState } from 'react'

import {
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'

import CategoryFormDialog from '@/components/admin/programmes/CategoryFormDialog'
import ProgrammeFormDialog from '@/components/admin/programmes/ProgrammeFormDialog'
import TutorAssignmentDialog from '@/components/admin/programmes/TutorAssignmentDialog'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { TableSearchInput } from '@/components/shared/TableSearchInput'
import { TableRefreshButton } from '@/components/shared/TableRefreshButton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import type { CategoryTreeNode } from '@/hooks/api/use-categories'
import {
  useAdminCategoryTree,
  useDeleteCategory,
  useUpdateCategory,
} from '@/hooks/api/use-categories'
import { useProgrammeById, useUpdateProgramme } from '@/hooks/useProgrammes'

// ─── Types ───────────────────────────────────────────────────────────────────

type ProgrammeNode = CategoryTreeNode['programmes'][number]

interface CategoryDialogState {
  open: boolean
  editCategory: {
    id: string
    title: string
    heading: string | null
    description: string | null
    parentId: string | null
  } | null
  defaultParentId: string | null
}

// ─── Programme row ────────────────────────────────────────────────────────────

function ProgrammeRow({
  prog,
  depth,
  onEdit,
  onToggleStatus,
  onManageTutors,
}: {
  prog: ProgrammeNode
  depth: number
  onEdit: (id: string) => void
  onToggleStatus: (id: string, current: boolean) => void
  onManageTutors: (id: string, title: string) => void
}) {
  return (
    <div
      className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-sm"
      style={{ marginLeft: depth * 24 }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-muted-foreground">📄</span>
        <span className="font-medium truncate">{prog.title}</span>
        <Badge variant={prog.isActive ? 'active' : 'destructive'} className="shrink-0 text-xs">
          {prog.isActive ? 'Active' : 'Inactive'}
        </Badge>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onEdit(prog.id)}>
            <Pencil className="mr-2 h-3.5 w-3.5" />
            Edit Programme
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onManageTutors(prog.id, prog.title)}>
            <Users className="mr-2 h-3.5 w-3.5" />
            Assign Tutors
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => onToggleStatus(prog.id, prog.isActive)}>
            {prog.isActive ? (
              <>
                <XCircle className="mr-2 h-3.5 w-3.5" />
                Deactivate
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 h-3.5 w-3.5" />
                Activate
              </>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

// ─── Category row (recursive) ─────────────────────────────────────────────────

function CategoryRow({
  node,
  depth,
  tree,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
  onToggleCategoryStatus,
  onAddProgramme,
  onEditProgramme,
  onToggleProgrammeStatus,
  onManageTutors,
}: {
  node: CategoryTreeNode
  depth: number
  tree: CategoryTreeNode[]
  onAddCategory: (parentId: string) => void
  onEditCategory: (cat: {
    id: string
    title: string
    heading: string | null
    description: string | null
    parentId: string | null
  }) => void
  onDeleteCategory: (id: string, title: string) => void
  onToggleCategoryStatus: (id: string, title: string, current: boolean) => void
  onAddProgramme: (categoryId: string) => void
  onEditProgramme: (id: string) => void
  onToggleProgrammeStatus: (id: string, current: boolean) => void
  onManageTutors: (id: string, title: string) => void
}) {
  const [expanded, setExpanded] = useState(true)
  const hasChildren = node.children.length > 0 || node.programmes.length > 0
  const ChevronIcon = expanded ? ChevronDown : ChevronRight
  const FolderIcon = expanded ? FolderOpen : Folder

  return (
    <div className="flex flex-col gap-1">
      {/* Category header */}
      <div
        className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2"
        style={{ marginLeft: depth * 24 }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            {hasChildren ? (
              <ChevronIcon className="h-4 w-4" />
            ) : (
              <span className="inline-block w-4" />
            )}
          </button>
          <FolderIcon className="h-4 w-4 shrink-0 text-primary" />
          <span className="font-semibold text-sm truncate">{node.title}</span>
          {!node.isActive && (
            <Badge variant="destructive" className="text-xs shrink-0">
              Inactive
            </Badge>
          )}
          <span className="hidden text-xs text-muted-foreground shrink-0 sm:inline">
            {node.programmes.length} course{node.programmes.length !== 1 ? 's' : ''}
            {node.children.length > 0 &&
              `, ${node.children.length} subcategor${node.children.length !== 1 ? 'ies' : 'y'}`}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Icon-only on mobile, label on sm+ */}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 sm:hidden"
            onClick={() => onAddProgramme(node.id)}
            title="Add Course"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="hidden h-7 px-2 text-xs sm:flex"
            onClick={() => onAddProgramme(node.id)}
          >
            <Plus className="mr-1 h-3 w-3" />
            Course
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onAddCategory(node.id)}>
                <Plus className="mr-2 h-3.5 w-3.5" />
                Add Subcategory
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  onEditCategory({
                    id: node.id,
                    title: node.title,
                    heading: node.heading,
                    description: node.description,
                    parentId: node.parentId,
                  })
                }
              >
                <Pencil className="mr-2 h-3.5 w-3.5" />
                Edit Category
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onToggleCategoryStatus(node.id, node.title, node.isActive)}
              >
                {node.isActive ? (
                  <>
                    <XCircle className="mr-2 h-3.5 w-3.5" />
                    Deactivate Category
                  </>
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-3.5 w-3.5" />
                    Activate Category
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => onDeleteCategory(node.id, node.title)}
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Delete Category
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Children */}
      {expanded && (
        <div className="flex flex-col gap-1">
          {node.children.map((child) => (
            <CategoryRow
              key={child.id}
              node={child}
              depth={depth + 1}
              tree={tree}
              onAddCategory={onAddCategory}
              onEditCategory={onEditCategory}
              onDeleteCategory={onDeleteCategory}
              onToggleCategoryStatus={onToggleCategoryStatus}
              onAddProgramme={onAddProgramme}
              onEditProgramme={onEditProgramme}
              onToggleProgrammeStatus={onToggleProgrammeStatus}
              onManageTutors={onManageTutors}
            />
          ))}
          {node.programmes.map((prog) => (
            <ProgrammeRow
              key={prog.id}
              prog={prog}
              depth={depth + 1}
              onEdit={onEditProgramme}
              onToggleStatus={onToggleProgrammeStatus}
              onManageTutors={onManageTutors}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

function filterTree(nodes: CategoryTreeNode[], query: string): CategoryTreeNode[] {
  if (!query) return nodes
  const q = query.toLowerCase()

  return nodes
    .map((node) => {
      // Filter programmes of this category
      const matchedProgrammes = node.programmes.filter((prog) =>
        prog.title.toLowerCase().includes(q)
      )

      // Filter subcategories of this category recursively
      const matchedChildren = filterTree(node.children, query)

      // Check if this category itself matches
      const categoryMatches = node.title.toLowerCase().includes(q)

      // If category matches, we keep it and keep all its children/programmes.
      // If it doesn't match, but has matching children or programmes, we keep it but only keep the matching ones.
      if (categoryMatches) {
        return node
      }

      if (matchedProgrammes.length > 0 || matchedChildren.length > 0) {
        return {
          ...node,
          programmes: matchedProgrammes,
          children: matchedChildren,
        }
      }

      return null
    })
    .filter((node): node is CategoryTreeNode => node !== null)
}

const AdminProgrammesPage = () => {
  const { data: tree = [], isLoading, refetch, isFetching } = useAdminCategoryTree()
  const [search, setSearch] = useState('')
  const updateProgramme = useUpdateProgramme()
  const updateCategory = useUpdateCategory()
  const deleteCategory = useDeleteCategory()

  // Category dialog
  const [catDialog, setCatDialog] = useState<CategoryDialogState>({
    open: false,
    editCategory: null,
    defaultParentId: null,
  })

  // Programme dialog — null = create, string = edit by id
  const [progDialogOpen, setProgDialogOpen] = useState(false)
  const [editProgrammeId, setEditProgrammeId] = useState<string | null>(null)
  const [defaultCategoryId, setDefaultCategoryId] = useState<string | null>(null)

  // Fetch full programme data when editing
  const { data: editProgrammeForDialog = null } = useProgrammeById(editProgrammeId ?? '')

  // Tutor assignment dialog
  const [tutorAssignTarget, setTutorAssignTarget] = useState<{
    id: string
    title: string
  } | null>(null)

  // Deactivate programme confirmation
  const [deactivateProgTarget, setDeactivateProgTarget] = useState<{
    id: string
    title: string
  } | null>(null)

  // Deactivate category confirmation
  const [deactivateCatTarget, setDeactivateCatTarget] = useState<{
    id: string
    title: string
  } | null>(null)

  // Delete category confirmation
  const [deleteCatTarget, setDeleteCatTarget] = useState<{ id: string; title: string } | null>(null)

  if (isLoading) return <LoadingSpinner />

  // Find programme in tree for deactivate title lookup
  function findProgramme(nodes: CategoryTreeNode[], id: string): ProgrammeNode | null {
    for (const node of nodes) {
      const found = node.programmes.find((p) => p.id === id)
      if (found) return found
      const deep = findProgramme(node.children, id)
      if (deep) return deep
    }
    return null
  }

  // ── Category handlers ──────────────────────────────────────────────────────

  const handleAddCategory = (parentId: string | null = null) => {
    setCatDialog({ open: true, editCategory: null, defaultParentId: parentId })
  }

  const handleEditCategory = (cat: {
    id: string
    title: string
    heading: string | null
    description: string | null
    parentId: string | null
  }) => {
    setCatDialog({ open: true, editCategory: cat, defaultParentId: null })
  }

  const handleDeleteCategory = (id: string, title: string) => {
    setDeleteCatTarget({ id, title })
  }

  const confirmDeleteCategory = () => {
    if (!deleteCatTarget) return
    deleteCategory.mutate(deleteCatTarget.id, {
      onSuccess: () => toast.success(`"${deleteCatTarget.title}" deleted`),
      onError: (err) => toast.error(err.message),
    })
    setDeleteCatTarget(null)
  }

  const handleToggleCategoryStatus = (id: string, title: string, current: boolean) => {
    if (current) {
      setDeactivateCatTarget({ id, title })
    } else {
      updateCategory.mutate(
        { id, data: { isActive: true } },
        {
          onSuccess: () => toast.success(`"${title}" activated`),
          onError: () => toast.error('Failed'),
        },
      )
    }
  }

  const confirmDeactivateCategory = () => {
    if (!deactivateCatTarget) return
    updateCategory.mutate(
      { id: deactivateCatTarget.id, data: { isActive: false } },
      {
        onSuccess: () => {
          toast.success(`"${deactivateCatTarget.title}" deactivated`)
          setDeactivateCatTarget(null)
        },
        onError: () => {
          toast.error('Failed to deactivate')
          setDeactivateCatTarget(null)
        },
      },
    )
  }

  // ── Programme handlers ─────────────────────────────────────────────────────

  const handleAddProgramme = (categoryId: string) => {
    setEditProgrammeId(null)
    setDefaultCategoryId(categoryId)
    setProgDialogOpen(true)
  }

  const handleEditProgramme = (id: string) => {
    setEditProgrammeId(id)
    setDefaultCategoryId(null)
    setProgDialogOpen(true)
  }

  const handleManageTutors = (id: string, title: string) => {
    setTutorAssignTarget({ id, title })
  }

  const handleToggleProgrammeStatus = (id: string, current: boolean) => {
    if (current) {
      const node = findProgramme(tree, id)
      if (node) setDeactivateProgTarget({ id, title: node.title })
    } else {
      updateProgramme.mutate(
        { id, data: { isActive: true } },
        {
          onSuccess: () => toast.success('Programme activated'),
          onError: () => toast.error('Failed'),
        },
      )
    }
  }

  const confirmDeactivateProgramme = () => {
    if (!deactivateProgTarget) return
    updateProgramme.mutate(
      { id: deactivateProgTarget.id, data: { isActive: false } },
      {
        onSuccess: () => {
          toast.success(`"${deactivateProgTarget.title}" deactivated`)
          setDeactivateProgTarget(null)
        },
        onError: () => {
          toast.error('Failed to deactivate')
          setDeactivateProgTarget(null)
        },
      },
    )
  }

  const filteredTree = filterTree(tree, search)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Courses</h1>
          <p className="mt-1 text-muted-foreground">
            Manage the course category tree and offerings.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" onClick={() => handleAddCategory(null)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Category
          </Button>
          <Button
            onClick={() => {
              setEditProgrammeId(null)
              setDefaultCategoryId(null)
              setProgDialogOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Course
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <TableSearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search categories or courses..."
        />
        <TableRefreshButton
          onRefetch={refetch}
          isFetching={isFetching}
          title="Reload course tree"
        />
      </div>

      <div className="flex flex-col gap-2">
        {tree.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-16 text-center text-muted-foreground">
            <FolderOpen className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p className="font-medium">No categories yet</p>
            <p className="mt-1 text-sm">Start by adding a root category.</p>
          </div>
        ) : filteredTree.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-16 text-center text-muted-foreground">
            <FolderOpen className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p className="font-medium">No results found</p>
            <p className="mt-1 text-sm">No categories or courses match &ldquo;{search}&rdquo;.</p>
          </div>
        ) : (
          filteredTree.map((node) => (
            <CategoryRow
              key={node.id}
              node={node}
              depth={0}
              tree={tree}
              onAddCategory={handleAddCategory}
              onEditCategory={handleEditCategory}
              onDeleteCategory={handleDeleteCategory}
              onToggleCategoryStatus={handleToggleCategoryStatus}
              onAddProgramme={handleAddProgramme}
              onEditProgramme={handleEditProgramme}
              onToggleProgrammeStatus={handleToggleProgrammeStatus}
              onManageTutors={handleManageTutors}
            />
          ))
        )}
      </div>

      {/* Tutor assignment dialog */}
      {tutorAssignTarget && (
        <TutorAssignmentDialog
          open={!!tutorAssignTarget}
          onOpenChange={(open) => !open && setTutorAssignTarget(null)}
          programmeId={tutorAssignTarget.id}
          programmeTitle={tutorAssignTarget.title}
        />
      )}

      {/* Category form dialog */}
      <CategoryFormDialog
        open={catDialog.open}
        onOpenChange={(open) => setCatDialog((s) => ({ ...s, open }))}
        editCategory={catDialog.editCategory}
        defaultParentId={catDialog.defaultParentId}
        tree={tree}
      />

      {/* Programme form dialog */}
      <ProgrammeFormDialog
        programme={editProgrammeForDialog}
        open={progDialogOpen}
        onOpenChange={setProgDialogOpen}
        defaultCategoryId={defaultCategoryId}
      />

      {/* Deactivate programme confirmation */}
      <AlertDialog
        open={!!deactivateProgTarget}
        onOpenChange={(open) => !open && setDeactivateProgTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate Course</AlertDialogTitle>
            <AlertDialogDescription>
              This will hide &ldquo;{deactivateProgTarget?.title}&rdquo; from the public listing.
              Continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeactivateProgramme}>Deactivate</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Deactivate category confirmation */}
      <AlertDialog
        open={!!deactivateCatTarget}
        onOpenChange={(open) => !open && setDeactivateCatTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate Category</AlertDialogTitle>
            <AlertDialogDescription>
              Deactivating &ldquo;{deactivateCatTarget?.title}&rdquo; will hide it and all its
              courses from public listings. Continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeactivateCategory}>Deactivate</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete category confirmation */}
      <AlertDialog
        open={!!deleteCatTarget}
        onOpenChange={(open) => !open && setDeleteCatTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Category</AlertDialogTitle>
            <AlertDialogDescription>
              Delete &ldquo;{deleteCatTarget?.title}&rdquo;? This cannot be undone. The category
              must have no subcategories or programmes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="text-destructive-foreground bg-destructive/80 hover:bg-destructive"
              onClick={confirmDeleteCategory}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default AdminProgrammesPage
