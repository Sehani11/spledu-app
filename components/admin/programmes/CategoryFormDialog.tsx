'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'

import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

import { useCreateCategory, useUpdateCategory } from '@/hooks/api/use-categories'
import type { CategoryTreeNode } from '@/hooks/api/use-categories'

const schema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters'),
  heading: z.string().optional(),
  description: z.string().optional(),
  parentId: z.string().nullable(),
})
type FormData = z.infer<typeof schema>

/** Flatten a tree into a list for the parent dropdown, excluding a given id and its descendants */
function flattenCategories(
  nodes: CategoryTreeNode[],
  excludeId?: string,
  depth = 0,
): { id: string; title: string; depth: number }[] {
  const result: { id: string; title: string; depth: number }[] = []
  for (const node of nodes) {
    if (node.id === excludeId) continue
    result.push({ id: node.id, title: node.title, depth })
    result.push(...flattenCategories(node.children, excludeId, depth + 1))
  }
  return result
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When set — editing an existing category */
  editCategory?: {
    id: string
    title: string
    heading: string | null
    description: string | null
    parentId: string | null
  } | null
  /** Pre-selected parentId when creating a subcategory */
  defaultParentId?: string | null
  /** Full tree for parent dropdown */
  tree: CategoryTreeNode[]
}

const CategoryFormDialog = ({ open, onOpenChange, editCategory, defaultParentId, tree }: Props) => {
  const createCategory = useCreateCategory()
  const updateCategory = useUpdateCategory()
  const isEdit = !!editCategory

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', heading: '', description: '', parentId: null },
  })

  useEffect(() => {
    if (open) {
      reset({
        title: editCategory?.title ?? '',
        heading: editCategory?.heading ?? '',
        description: editCategory?.description ?? '',
        parentId: editCategory?.parentId ?? defaultParentId ?? null,
      })
    }
  }, [open, editCategory, defaultParentId, reset])

  const parentId = watch('parentId')
  const flatOptions = flattenCategories(tree, editCategory?.id ?? undefined)

  const onSubmit = (data: FormData) => {
    const heading = data.heading?.trim() || null
    const description = data.description?.trim() || null
    if (isEdit && editCategory) {
      updateCategory.mutate(
        {
          id: editCategory.id,
          data: { title: data.title, heading, description, parentId: data.parentId },
        },
        {
          onSuccess: () => {
            toast.success('Category updated')
            onOpenChange(false)
          },
          onError: (err) => toast.error(err.message),
        },
      )
    } else {
      createCategory.mutate(
        { title: data.title, heading, description, parentId: data.parentId },
        {
          onSuccess: () => {
            toast.success('Category created')
            onOpenChange(false)
          },
          onError: (err) => toast.error(err.message),
        },
      )
    }
  }

  const isPending = createCategory.isPending || updateCategory.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Category' : 'New Category'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update category details.' : 'Add a new category to the programme tree.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="cat-title">Title *</Label>
            <Input id="cat-title" placeholder="e.g. Exam Preparation" {...register('title')} />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="cat-heading">
              Heading <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Input
              id="cat-heading"
              placeholder="e.g. Achieve Your Dream Score with Expert IELTS Preparation!"
              {...register('heading')}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="cat-description">
              Description <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Textarea
              id="cat-description"
              rows={3}
              placeholder="Short description shown on the programme listing page when this category is selected..."
              {...register('description')}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label>Parent Category</Label>
            <Select
              value={parentId ?? 'none'}
              onValueChange={(v) => setValue('parentId', v === 'none' ? null : v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Top-level (no parent)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Top-level (no parent)</SelectItem>
                {flatOptions.map((opt) => (
                  <SelectItem key={opt.id} value={opt.id}>
                    {'\u00A0'.repeat(opt.depth * 3)}
                    {opt.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Category'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default CategoryFormDialog
