'use client'

import { useState } from 'react'

import type { ContentFilters } from '@/types'
import { BookOpen, File, FileText, MoreHorizontal, Search, Video } from 'lucide-react'
import { toast } from 'sonner'

import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { useContent, useUpdateContent } from '@/hooks/useContent'

const typeIcons: Record<string, typeof FileText> = {
  course: BookOpen,
  material: FileText,
  video: Video,
  document: File,
}

const AdminContentPage = () => {
  const [filters, setFilters] = useState<ContentFilters>({})
  const { data: content, isLoading } = useContent(filters)
  const updateContent = useUpdateContent()

  if (isLoading) return <LoadingSpinner />

  const items = content ?? []

  const handleStatusChange = (itemId: string, status: 'published' | 'draft' | 'archived') => {
    updateContent.mutate(
      { id: itemId, data: { status } },
      {
        onSuccess: () => toast.success(`Content ${status}`),
      },
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Content</h1>
        <p className="mt-1 text-muted-foreground">
          Manage courses, materials, and digital content.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle className="text-lg">All Content</CardTitle>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative w-full sm:w-56">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search content..."
                  value={filters.search ?? ''}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  className="pl-9"
                />
              </div>
              <Select
                value={filters.type ?? 'all'}
                onValueChange={(v) => setFilters({ ...filters, type: v === 'all' ? undefined : v })}
              >
                <SelectTrigger className="w-full sm:w-36">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="course">Courses</SelectItem>
                  <SelectItem value="material">Materials</SelectItem>
                  <SelectItem value="video">Videos</SelectItem>
                  <SelectItem value="document">Documents</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={filters.status ?? 'all'}
                onValueChange={(v) =>
                  setFilters({ ...filters, status: v === 'all' ? undefined : v })
                }
              >
                <SelectTrigger className="w-full sm:w-36">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Downloads</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const Icon = typeIcons[item.type] ?? FileText
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium text-foreground">{item.title}</span>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize text-muted-foreground">
                        {item.type}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{item.category}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            item.status === 'published'
                              ? 'default'
                              : item.status === 'draft'
                                ? 'outline'
                                : 'secondary'
                          }
                        >
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{item.downloads}</TableCell>
                      <TableCell className="font-medium">${item.price}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {item.status !== 'published' && (
                              <DropdownMenuItem
                                onClick={() => handleStatusChange(item.id, 'published')}
                              >
                                Publish
                              </DropdownMenuItem>
                            )}
                            {item.status !== 'draft' && (
                              <DropdownMenuItem
                                onClick={() => handleStatusChange(item.id, 'draft')}
                              >
                                Move to Draft
                              </DropdownMenuItem>
                            )}
                            {item.status !== 'archived' && (
                              <DropdownMenuItem
                                onClick={() => handleStatusChange(item.id, 'archived')}
                              >
                                Archive
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default AdminContentPage
