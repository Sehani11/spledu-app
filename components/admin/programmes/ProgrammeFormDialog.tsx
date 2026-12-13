'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
// useRef used in ItemListEditor
import { Controller, useForm } from 'react-hook-form'

import type { Programme } from '@/types'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus as PlusIcon, X } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'

import ImageUpload from '@/components/shared/ImageUpload'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'

import { useAdminCategoryTree } from '@/hooks/api/use-categories'
import type { CategoryTreeNode } from '@/hooks/api/use-categories'
import {
  useCountryPrices,
  useDeleteCountryPrice,
  useUpsertCountryPrice,
} from '@/hooks/api/use-payments'
import { useCreateProgramme, useUpdateProgramme } from '@/hooks/useProgrammes'

const LK_COUNTRY = 'LK'
const LK_CURRENCY = 'LKR'

// TODO: Re-enable 'self-paced' and 'download' once those delivery/fulfilment flows are ready.
const DELIVERY_TYPES = ['live', 'group-live'] as const
const DELIVERY_LABELS: Record<string, string> = {
  'self-paced': 'Self-Paced',
  live: 'Live',
  download: 'Download',
  'group-live': 'Group Live',
}
const DURATION_UNITS = ['hours', 'days', 'weeks', 'months'] as const
const UNIT_TO_HOURS: Record<string, number> = {
  hours: 1,
  days: 24,
  weeks: 168,
  months: 720,
}

function hoursToDisplay(hours: number): { value: number; unit: (typeof DURATION_UNITS)[number] } {
  if (hours % 720 === 0) return { value: hours / 720, unit: 'months' }
  if (hours % 168 === 0) return { value: hours / 168, unit: 'weeks' }
  if (hours % 24 === 0) return { value: hours / 24, unit: 'days' }
  return { value: hours, unit: 'hours' }
}

/** Flatten tree for category dropdown */
function flattenTree(
  nodes: CategoryTreeNode[],
  depth = 0,
): { id: string; title: string; depth: number }[] {
  const result: { id: string; title: string; depth: number }[] = []
  for (const node of nodes) {
    result.push({ id: node.id, title: node.title, depth })
    if (node.children.length > 0) result.push(...flattenTree(node.children, depth + 1))
  }
  return result
}

const programmeSchema = z
  .object({
    title: z.string().min(3, 'Title must be at least 3 characters'),
    description: z.string().min(10, 'Description must be at least 10 characters'),
    level: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional(),
    categoryId: z.string().nullable().optional(),
    deliveryTypes: z
      .array(z.enum(['self-paced', 'live', 'download', 'group-live']))
      .min(1, 'Select at least one delivery type'),
    priceSelfPaced: z.coerce.number().min(0).optional(),
    priceDownload: z.coerce.number().min(0).optional(),
    liveHourlyRate: z.coerce.number().min(0).optional(),
    liveSessionDuration: z.coerce.number().min(0).optional(),
    liveSessionDurationUnit: z.enum(['hours', 'days', 'weeks', 'months']).optional(),
    groupLiveHourlyRate: z.coerce.number().min(0).optional(),
    groupLiveSessionDuration: z.coerce.number().min(0).optional(),
    groupLiveSessionDurationUnit: z.enum(['hours', 'days', 'weeks', 'months']).optional(),
    maxGroupParticipants: z.coerce.number().int().min(1).optional(),
    badge: z.string().optional(),
    imageUrl: z
      .string()
      .refine(
        (v) => v === '' || /^https?:\/\//.test(v) || /^\/[^\s]*$/.test(v),
        "Must be a valid URL or a relative path starting with '/'",
      )
      .optional(),
    featured: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (
      data.deliveryTypes.includes('self-paced') &&
      (data.priceSelfPaced === undefined || data.priceSelfPaced === null)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Price required for Self-Paced',
        path: ['priceSelfPaced'],
      })
    }
    if (
      data.deliveryTypes.includes('download') &&
      (data.priceDownload === undefined || data.priceDownload === null)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Price required for Download',
        path: ['priceDownload'],
      })
    }
    if (data.deliveryTypes.includes('group-live')) {
      if (!data.groupLiveHourlyRate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Hourly rate required for Group Live',
          path: ['groupLiveHourlyRate'],
        })
      }
      if (!data.groupLiveSessionDuration || data.groupLiveSessionDuration <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Session duration required for Group Live',
          path: ['groupLiveSessionDuration'],
        })
      }
      if (!data.groupLiveSessionDurationUnit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Select a duration unit',
          path: ['groupLiveSessionDurationUnit'],
        })
      }
    }
    if (data.deliveryTypes.includes('live')) {
      if (!data.liveHourlyRate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Hourly rate required for Live',
          path: ['liveHourlyRate'],
        })
      }
      if (!data.liveSessionDuration || data.liveSessionDuration <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Session duration required for Live',
          path: ['liveSessionDuration'],
        })
      }
      if (!data.liveSessionDurationUnit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Select a duration unit',
          path: ['liveSessionDurationUnit'],
        })
      }
    }
  })

type ProgrammeFormData = z.infer<typeof programmeSchema>

function generateSlugPreview(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

// ─── Page content editor (dynamic sections) ──────────────────────────────────

type ContentSection = { label: string; items: string[] }

function ItemListEditor({
  items,
  onChange,
}: {
  items: string[]
  onChange: (items: string[]) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)

  const update = (i: number, value: string) => {
    const next = [...items]
    next[i] = value
    onChange(next)
  }

  const remove = (i: number) => onChange(items.filter((_, idx) => idx !== i))

  const add = () => {
    onChange([...items, ''])
    setTimeout(() => {
      const inputs = containerRef.current?.querySelectorAll('input')
      if (inputs) inputs[inputs.length - 1]?.focus()
    }, 0)
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            value={item}
            onChange={(e) => update(i, e.target.value)}
            placeholder={`Item ${i + 1}`}
            className="flex-1 h-8 text-sm"
          />
          <button
            type="button"
            onClick={() => remove(i)}
            className="shrink-0 text-muted-foreground hover:text-destructive"
            aria-label="Remove item"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-fit h-7 px-2 text-xs"
        onClick={add}
      >
        <PlusIcon className="mr-1 h-3 w-3" />
        Add item
      </Button>
    </div>
  )
}

function PageContentEditor({
  sections,
  onChange,
}: {
  sections: ContentSection[]
  onChange: (sections: ContentSection[]) => void
}) {
  const updateLabel = (i: number, label: string) => {
    const next = [...sections]
    next[i] = { ...next[i], label }
    onChange(next)
  }

  const updateItems = (i: number, items: string[]) => {
    const next = [...sections]
    next[i] = { ...next[i], items }
    onChange(next)
  }

  const removeSection = (i: number) => onChange(sections.filter((_, idx) => idx !== i))

  const addSection = () => onChange([...sections, { label: '', items: [] }])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Label>Page Content Sections</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={addSection}
        >
          <PlusIcon className="mr-1 h-3 w-3" />
          Add section
        </Button>
      </div>
      {sections.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No sections yet — add one to display content on the programme page.
        </p>
      )}
      {sections.map((section, i) => (
        <div
          key={i}
          className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3"
        >
          <div className="flex items-center gap-2">
            <Input
              value={section.label}
              onChange={(e) => updateLabel(i, e.target.value)}
              placeholder="Section heading (e.g. Who this is for)"
              className="flex-1 h-8 text-sm font-medium"
            />
            <button
              type="button"
              onClick={() => removeSection(i)}
              className="shrink-0 text-muted-foreground hover:text-destructive"
              aria-label="Remove section"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ItemListEditor items={section.items} onChange={(items) => updateItems(i, items)} />
        </div>
      ))}
    </div>
  )
}

interface ProgrammeFormDialogProps {
  programme: Programme | null
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultCategoryId?: string | null
}

const ProgrammeFormDialog = ({
  programme,
  open,
  onOpenChange,
  defaultCategoryId,
}: ProgrammeFormDialogProps) => {
  const createProgramme = useCreateProgramme()
  const updateProgramme = useUpdateProgramme()
  const isEdit = !!programme

  // Category tree for dropdown
  const { data: categoryTree = [] } = useAdminCategoryTree()
  const flatCategories = useMemo(() => flattenTree(categoryTree), [categoryTree])

  // Dynamic page content sections
  const [contentSections, setContentSections] = useState<ContentSection[]>([])

  // Sri Lanka country pricing state (edit mode only)
  const [lkPrices, setLkPrices] = useState<Record<string, string>>({})
  const { data: existingCountryPrices } = useCountryPrices(programme?.id, LK_COUNTRY)
  const upsertCountryPrice = useUpsertCountryPrice(programme?.id ?? '')
  const deleteCountryPrice = useDeleteCountryPrice(programme?.id ?? '')

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ProgrammeFormData>({
    resolver: zodResolver(programmeSchema),
    defaultValues: {
      title: '',
      description: '',
      level: undefined,
      categoryId: null,
      deliveryTypes: [],
      priceSelfPaced: undefined,
      priceDownload: undefined,
      liveHourlyRate: undefined,
      liveSessionDuration: undefined,
      liveSessionDurationUnit: 'hours',
      groupLiveHourlyRate: undefined,
      groupLiveSessionDuration: undefined,
      groupLiveSessionDurationUnit: 'hours',
      maxGroupParticipants: undefined,
      badge: '',
      imageUrl: '',
      featured: false,
    },
  })

  // Load existing LK prices into local state when dialog opens
  useEffect(() => {
    if (open && existingCountryPrices) {
      const map: Record<string, string> = {}
      for (const cp of existingCountryPrices) {
        map[cp.deliveryType] = String(cp.price)
      }
      setLkPrices(map)
    }
    if (!open) setLkPrices({})
  }, [open, existingCountryPrices])

  useEffect(() => {
    if (open && programme) {
      const pc = (programme.pageContent ?? {}) as Record<string, string[]>
      setContentSections(Object.entries(pc).map(([label, items]) => ({ label, items })))
    }
    if (!open) setContentSections([])
  }, [open, programme])

  useEffect(() => {
    if (programme && open) {
      const pricing = (programme.deliveryPricing ?? {}) as Record<string, number>
      const liveDuration = programme.liveSessionDurationHours
        ? hoursToDisplay(programme.liveSessionDurationHours)
        : { value: undefined, unit: 'hours' as const }
      const groupLiveDuration = pricing['group-live-hours']
        ? hoursToDisplay(pricing['group-live-hours'])
        : { value: undefined, unit: 'hours' as const }

      reset({
        title: programme.title,
        description: programme.description,
        level: (programme.level as ProgrammeFormData['level']) ?? undefined,
        categoryId: programme.categoryId ?? null,
        deliveryTypes: (programme.deliveryTypes ?? []) as ProgrammeFormData['deliveryTypes'],
        priceSelfPaced: pricing['self-paced'],
        priceDownload: pricing['download'],
        liveHourlyRate: programme.liveHourlyRate ?? undefined,
        liveSessionDuration: liveDuration.value as number | undefined,
        liveSessionDurationUnit: liveDuration.unit,
        groupLiveHourlyRate: pricing['group-live-rate'] ?? undefined,
        groupLiveSessionDuration: groupLiveDuration.value as number | undefined,
        groupLiveSessionDurationUnit: groupLiveDuration.unit,
        maxGroupParticipants: (programme as any).maxGroupParticipants ?? undefined,
        badge: programme.badge || '',
        imageUrl: programme.imageUrl || '',
        featured: programme.featured,
      })
    } else if (!programme && open) {
      reset({
        title: '',
        description: '',
        level: undefined,
        categoryId: defaultCategoryId ?? null,
        deliveryTypes: [],
        priceSelfPaced: undefined,
        priceDownload: undefined,
        liveHourlyRate: undefined,
        liveSessionDuration: undefined,
        liveSessionDurationUnit: 'hours',
        groupLiveHourlyRate: undefined,
        groupLiveSessionDuration: undefined,
        groupLiveSessionDurationUnit: 'hours',
        maxGroupParticipants: undefined,
        badge: '',
        imageUrl: '',
        featured: false,
      })
    }
  }, [programme, open, reset, defaultCategoryId])

  const title = watch('title')
  const deliveryTypes = watch('deliveryTypes')
  const liveHourlyRate = watch('liveHourlyRate')
  const liveSessionDuration = watch('liveSessionDuration')
  const liveSessionDurationUnit = watch('liveSessionDurationUnit')
  const groupLiveHourlyRate = watch('groupLiveHourlyRate')
  const groupLiveSessionDuration = watch('groupLiveSessionDuration')
  const groupLiveSessionDurationUnit = watch('groupLiveSessionDurationUnit')
  const slugPreview = useMemo(() => generateSlugPreview(title || ''), [title])

  // Auto-computed live price preview
  const computedLivePrice = useMemo(() => {
    if (!liveHourlyRate || !liveSessionDuration || !liveSessionDurationUnit) return null
    const hours = liveSessionDuration * UNIT_TO_HOURS[liveSessionDurationUnit]
    return liveHourlyRate * hours
  }, [liveHourlyRate, liveSessionDuration, liveSessionDurationUnit])

  // Auto-computed group-live price preview
  const computedGroupLivePrice = useMemo(() => {
    if (!groupLiveHourlyRate || !groupLiveSessionDuration || !groupLiveSessionDurationUnit)
      return null
    const hours = groupLiveSessionDuration * UNIT_TO_HOURS[groupLiveSessionDurationUnit]
    return groupLiveHourlyRate * hours
  }, [groupLiveHourlyRate, groupLiveSessionDuration, groupLiveSessionDurationUnit])

  const toggleDeliveryType = (type: (typeof DELIVERY_TYPES)[number]) => {
    const current = deliveryTypes ?? []
    if (current.includes(type)) {
      setValue(
        'deliveryTypes',
        current.filter((t) => t !== type) as ProgrammeFormData['deliveryTypes'],
        { shouldValidate: true },
      )
    } else {
      setValue('deliveryTypes', [...current, type] as ProgrammeFormData['deliveryTypes'], {
        shouldValidate: true,
      })
    }
  }

  const onSubmit = (data: ProgrammeFormData) => {
    const liveSessionDurationHours =
      data.deliveryTypes.includes('live') &&
      data.liveSessionDuration &&
      data.liveSessionDurationUnit
        ? data.liveSessionDuration * UNIT_TO_HOURS[data.liveSessionDurationUnit]
        : null

    const groupLiveDurationHours =
      data.deliveryTypes.includes('group-live') &&
      data.groupLiveSessionDuration &&
      data.groupLiveSessionDurationUnit
        ? data.groupLiveSessionDuration * UNIT_TO_HOURS[data.groupLiveSessionDurationUnit]
        : null

    const deliveryPricing: Record<string, number> = {}
    if (data.deliveryTypes.includes('self-paced'))
      deliveryPricing['self-paced'] = data.priceSelfPaced ?? 0
    if (data.deliveryTypes.includes('download'))
      deliveryPricing['download'] = data.priceDownload ?? 0
    if (data.deliveryTypes.includes('live') && data.liveHourlyRate && liveSessionDurationHours) {
      deliveryPricing['live'] = data.liveHourlyRate * liveSessionDurationHours
    }
    if (
      data.deliveryTypes.includes('group-live') &&
      data.groupLiveHourlyRate &&
      groupLiveDurationHours
    ) {
      deliveryPricing['group-live'] = data.groupLiveHourlyRate * groupLiveDurationHours
      deliveryPricing['group-live-rate'] = data.groupLiveHourlyRate
      deliveryPricing['group-live-hours'] = groupLiveDurationHours
    }

    const submitData = {
      title: data.title,
      description: data.description,
      pageContent: Object.fromEntries(
        contentSections
          .filter((s) => s.label.trim() !== '')
          .map((s) => [s.label.trim(), s.items.filter((i) => i.trim() !== '')]),
      ),
      level: data.level ?? null,
      categoryId: data.categoryId ?? null,
      deliveryTypes: data.deliveryTypes,
      deliveryPricing,
      liveHourlyRate: data.deliveryTypes.includes('live') ? (data.liveHourlyRate ?? null) : null,
      liveSessionDurationHours,
      maxGroupParticipants: data.deliveryTypes.includes('group-live')
        ? (data.maxGroupParticipants ?? null)
        : null,
      badge: data.badge,
      imageUrl: data.imageUrl,
      featured: data.featured,
    }

    if (isEdit && programme) {
      updateProgramme.mutate(
        { id: programme.id, data: submitData },
        {
          onSuccess: async () => {
            // Save all non-empty LKR prices alongside the main programme update
            const lkSaves = Object.entries(lkPrices)
              .filter(([, raw]) => raw !== '' && !isNaN(parseFloat(raw)) && parseFloat(raw) >= 0)
              .map(([dt, raw]) =>
                upsertCountryPrice.mutateAsync({
                  country: LK_COUNTRY,
                  deliveryType: dt,
                  price: parseFloat(raw),
                  currency: LK_CURRENCY,
                }),
              )
            await Promise.all(lkSaves).catch(() => {
              // Non-fatal — programme saved, just warn about LKR prices
              toast.warning('Programme saved but some LKR prices could not be saved')
            })
            toast.success('Programme updated successfully')
            onOpenChange(false)
          },
          onError: (err) => {
            toast.error(err.message || 'Failed to update programme')
          },
        },
      )
    } else {
      createProgramme.mutate(submitData, {
        onSuccess: () => {
          toast.success('Programme created successfully')
          onOpenChange(false)
        },
        onError: (err) => {
          toast.error(err.message || 'Failed to create programme')
        },
      })
    }
  }

  const isPending =
    createProgramme.isPending || updateProgramme.isPending || upsertCountryPrice.isPending
  const hasLive = deliveryTypes?.includes('live')
  const hasGroupLive = deliveryTypes?.includes('group-live')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Course' : 'Create Course'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update course details.' : 'Add a new course to the platform.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {/* Title */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="title">Title *</Label>
            <Input id="title" {...register('title')} />
            {errors.title && (
              <p className="body-text-xs text-destructive">{errors.title.message}</p>
            )}
            {!isEdit && slugPreview && (
              <p className="body-text-xs text-muted-foreground">URL: /programmes/{slugPreview}</p>
            )}
          </div>

          {/* Description */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="description">Description *</Label>
            <Textarea id="description" rows={4} {...register('description')} />
            {errors.description && (
              <p className="body-text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>

          {/* Dynamic page content sections */}
          <PageContentEditor sections={contentSections} onChange={setContentSections} />

          {/* Category + Level */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label>Category</Label>
              <Select
                value={watch('categoryId') ?? 'none'}
                onValueChange={(v) => setValue('categoryId', v === 'none' ? null : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {flatCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {'\u00A0'.repeat(cat.depth * 3)}
                      {cat.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Level</Label>
              <Controller
                control={control}
                name="level"
                render={({ field }) => (
                  <Select
                    value={field.value ?? 'none'}
                    onValueChange={(v) => field.onChange(v === 'none' ? undefined : v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Optional" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="Beginner">Beginner</SelectItem>
                      <SelectItem value="Intermediate">Intermediate</SelectItem>
                      <SelectItem value="Advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {/* Delivery Types (multi-select checkboxes) */}
          <div className="flex flex-col gap-2">
            <Label>Delivery Types *</Label>
            <div className="flex gap-4">
              {DELIVERY_TYPES.map((type) => (
                <label
                  key={type}
                  className="flex cursor-pointer w-full items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors hover:bg-muted"
                >
                  <Checkbox
                    checked={deliveryTypes?.includes(type) ?? false}
                    onCheckedChange={() => toggleDeliveryType(type)}
                  />
                  {DELIVERY_LABELS[type]}
                </label>
              ))}
            </div>
            {errors.deliveryTypes && (
              <p className="body-text-xs text-destructive">{errors.deliveryTypes.message}</p>
            )}
          </div>

          {/* Per-type flat pricing (self-paced, download) */}
          {deliveryTypes &&
            (deliveryTypes.includes('self-paced') || deliveryTypes.includes('download')) && (
              <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3">
                <p className="text-sm font-medium">Pricing</p>
                {deliveryTypes.includes('self-paced') && (
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="priceSelfPaced">Self-Paced Price (GBP) *</Label>
                    <Input
                      id="priceSelfPaced"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      {...register('priceSelfPaced')}
                    />
                    {errors.priceSelfPaced && (
                      <p className="body-text-xs text-destructive">
                        {errors.priceSelfPaced.message}
                      </p>
                    )}
                  </div>
                )}
                {deliveryTypes.includes('download') && (
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="priceDownload">Download Price (GBP) *</Label>
                    <Input
                      id="priceDownload"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      {...register('priceDownload')}
                    />
                    {errors.priceDownload && (
                      <p className="body-text-xs text-destructive">
                        {errors.priceDownload.message}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

          {/* Live Session Settings */}
          {hasLive && (
            <div className="flex flex-col gap-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
              <p className="text-sm font-medium text-indigo-800">Live Session Settings</p>

              <div className="flex flex-col gap-1">
                <Label htmlFor="liveHourlyRate">Hourly Rate (GBP) *</Label>
                <Input
                  id="liveHourlyRate"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 25.00"
                  {...register('liveHourlyRate')}
                />
                {errors.liveHourlyRate && (
                  <p className="body-text-xs text-destructive">{errors.liveHourlyRate.message}</p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <Label>Session Duration *</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="e.g. 2"
                    className="flex-1"
                    {...register('liveSessionDuration')}
                  />
                  <Controller
                    control={control}
                    name="liveSessionDurationUnit"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder="Unit" />
                        </SelectTrigger>
                        <SelectContent>
                          {DURATION_UNITS.map((u) => (
                            <SelectItem key={u} value={u} className="capitalize">
                              {u.charAt(0).toUpperCase() + u.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                {errors.liveSessionDuration && (
                  <p className="body-text-xs text-destructive">
                    {errors.liveSessionDuration.message}
                  </p>
                )}
                {errors.liveSessionDurationUnit && (
                  <p className="body-text-xs text-destructive">
                    {errors.liveSessionDurationUnit.message}
                  </p>
                )}
              </div>

              {/* Auto-computed live price preview */}
              {computedLivePrice !== null && (
                <div className="rounded-md bg-indigo-100 px-3 py-2 text-sm text-indigo-800">
                  Live session price:{' '}
                  <span className="font-semibold">£{computedLivePrice.toFixed(2)}</span>
                  <span className="ml-1 text-xs text-indigo-600">(hourly rate × total hours)</span>
                </div>
              )}
            </div>
          )}

          {/* Group Live Session Settings */}
          {hasGroupLive && (
            <div className="flex flex-col gap-3 rounded-lg border border-violet-200 bg-violet-50/50 p-3">
              <p className="text-sm font-medium text-violet-800">Group Live Session Settings</p>

              <div className="flex flex-col gap-1">
                <Label htmlFor="groupLiveHourlyRate">Hourly Rate (GBP) *</Label>
                <Input
                  id="groupLiveHourlyRate"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 20.00"
                  {...register('groupLiveHourlyRate')}
                />
                {errors.groupLiveHourlyRate && (
                  <p className="body-text-xs text-destructive">
                    {errors.groupLiveHourlyRate.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <Label>Session Duration *</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="e.g. 2"
                    className="flex-1"
                    {...register('groupLiveSessionDuration')}
                  />
                  <Controller
                    control={control}
                    name="groupLiveSessionDurationUnit"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder="Unit" />
                        </SelectTrigger>
                        <SelectContent>
                          {DURATION_UNITS.map((u) => (
                            <SelectItem key={u} value={u} className="capitalize">
                              {u.charAt(0).toUpperCase() + u.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                {errors.groupLiveSessionDuration && (
                  <p className="body-text-xs text-destructive">
                    {errors.groupLiveSessionDuration.message}
                  </p>
                )}
                {errors.groupLiveSessionDurationUnit && (
                  <p className="body-text-xs text-destructive">
                    {errors.groupLiveSessionDurationUnit.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="maxGroupParticipants">Max Participants</Label>
                <Input
                  id="maxGroupParticipants"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="e.g. 10"
                  {...register('maxGroupParticipants')}
                />
                {errors.maxGroupParticipants && (
                  <p className="body-text-xs text-destructive">
                    {errors.maxGroupParticipants.message}
                  </p>
                )}
              </div>

              {computedGroupLivePrice !== null && (
                <div className="rounded-md bg-violet-100 px-3 py-2 text-sm text-violet-800">
                  Group live session price:{' '}
                  <span className="font-semibold">£{computedGroupLivePrice.toFixed(2)}</span>
                  <span className="ml-1 text-xs text-violet-600">(hourly rate × total hours)</span>
                </div>
              )}
            </div>
          )}

          {/* Badge */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="badge">Badge</Label>
            <Input id="badge" placeholder="e.g. Popular" {...register('badge')} />
          </div>

          {/* Banner image */}
          <div className="flex flex-col gap-2">
            <Label>Banner Image</Label>
            <ImageUpload
              value={watch('imageUrl') ?? ''}
              onChange={(url) => setValue('imageUrl', url, { shouldValidate: true })}
              uploadEndpoint="/api/v1/admin/uploads/programme-banner"
              disabled={isPending}
            />
            {errors.imageUrl && (
              <p className="body-text-xs text-destructive">{errors.imageUrl.message}</p>
            )}
          </div>

          {/* Featured */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="featured"
              checked={watch('featured')}
              onCheckedChange={(checked) => setValue('featured', checked === true)}
            />
            <Label htmlFor="featured" className="cursor-pointer">
              Featured programme
            </Label>
          </div>

          {/* Sri Lanka Country Pricing (edit mode only) */}
          {isEdit && deliveryTypes && deliveryTypes.length > 0 && (
            <>
              <Separator />
              <div className="flex flex-col gap-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
                <div>
                  <p className="text-sm font-medium text-indigo-800">🇱🇰 Sri Lanka Pricing (LKR)</p>
                  <p className="mt-0.5 text-xs text-indigo-600">
                    Optional. Set LKR prices for Sri Lankan learners. Leave blank to use default GBP
                    pricing.
                  </p>
                </div>
                {deliveryTypes.map((dt) => (
                  <div key={dt} className="flex items-end gap-2">
                    <div className="flex-1 flex flex-col gap-1">
                      <Label htmlFor={`lk-${dt}`} className="text-xs capitalize">
                        {DELIVERY_LABELS[dt]}{' '}
                        {dt === 'live' || dt === 'group-live' ? 'Hourly Rate (LKR)' : 'Price (LKR)'}
                      </Label>
                      {(dt === 'live' || dt === 'group-live') && (
                        <p className="text-xs text-muted-foreground -mt-0.5">
                          Per-hour rate — total shown to learner = rate × hours booked
                        </p>
                      )}
                      <Input
                        id={`lk-${dt}`}
                        type="number"
                        step="1"
                        min="0"
                        placeholder="e.g. 15000"
                        value={lkPrices[dt] ?? ''}
                        onChange={(e) => setLkPrices((prev) => ({ ...prev, [dt]: e.target.value }))}
                      />
                    </div>
                    {existingCountryPrices?.some((cp) => cp.deliveryType === dt) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        disabled={deleteCountryPrice.isPending}
                        onClick={async () => {
                          try {
                            await deleteCountryPrice.mutateAsync({
                              country: LK_COUNTRY,
                              deliveryType: dt,
                            })
                            setLkPrices((prev) => {
                              const n = { ...prev }
                              delete n[dt]
                              return n
                            })
                            toast.success('LKR price removed')
                          } catch {
                            toast.error('Failed to remove')
                          }
                        }}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Programme'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default ProgrammeFormDialog
