'use client'

import { useState } from 'react'

import { Ban, CheckCircle, MoreHorizontal, Trash2 } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ProgrammeCombobox } from '@/components/shared/ProgrammeCombobox'
import { TableSearchInput } from '@/components/shared/TableSearchInput'
import { TableRefreshButton } from '@/components/shared/TableRefreshButton'
import { SortableTableHead } from '@/components/shared/SortableTableHead'
import { TableLoadingSkeleton } from '@/components/shared/TableLoadingSkeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import {
  useDeleteAssignment,
  useToggleAssignment,
  useTutorAssignments,
} from '@/hooks/api/use-tutor-assignments'
import { useDebounce } from '@/hooks/useDebounce'

import { AssignTutorDialog } from './AssignTutorDialog'

interface Programme {
  id: string
  title: string
}

export function TutorAssignmentsList({ programmes }: { programmes: Programme[] }) {
  const [programmeFilter, setProgrammeFilter] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const debouncedSearch = useDebounce(search, 400)

  const filters = {
    ...(programmeFilter ? { programmeId: programmeFilter } : {}),
    search: debouncedSearch,
    sortOrder,
  }
  const { data: assignments, isLoading, isError, error, refetch, isFetching } = useTutorAssignments(filters)
  const toggleAssignment = useToggleAssignment()
  const deleteAssignment = useDeleteAssignment()

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-64">
            <ProgrammeCombobox
              programmes={programmes}
              value={programmeFilter}
              onValueChange={setProgrammeFilter}
              placeholder="All Courses"
              allowClear
              clearLabel="All Courses"
            />
          </div>

          <TableSearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search assignments..."
            className="w-full sm:w-60"
          />

          <TableRefreshButton
            onRefetch={refetch}
            isFetching={isFetching}
            title="Reload assignments"
          />
        </div>
        <AssignTutorDialog programmes={programmes} />
      </div>

      {isLoading ? (
        <TableLoadingSkeleton />
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Failed to load assignments
          {error instanceof Error ? `: ${error.message}` : ''}
        </div>
      ) : !assignments || assignments.length === 0 ? (
        <div className="rounded-lg border bg-muted/50 p-8 text-center">
          <p className="text-muted-foreground">
            No tutor assignments found. Click &quot;Assign Tutor&quot; to get started.
          </p>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tutor</TableHead>
                <TableHead>Course</TableHead>
                <SortableTableHead
                  label="Assigned"
                  sortOrder={sortOrder}
                  onToggle={() => setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
                  className="font-semibold text-xs uppercase"
                />
                <TableHead>Status</TableHead>
                <TableHead className="w-28">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.map((assignment) => (
                <TableRow key={assignment.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage
                          src={assignment.tutor.profilePhotoUrl ?? undefined}
                          alt={assignment.tutor.fullName}
                        />
                        <AvatarFallback>
                          {assignment.tutor.fullName
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .toUpperCase()
                            .slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{assignment.tutor.fullName}</p>
                        <p className="text-xs text-muted-foreground">{assignment.tutor.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{assignment.programme.title}</TableCell>
                  <TableCell>{new Date(assignment.assignedAt).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Badge
                      className={
                        assignment.isActive
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }
                    >
                      {assignment.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Open menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => toggleAssignment.mutate(assignment.id)}
                          disabled={toggleAssignment.isPending}
                        >
                          {assignment.isActive ? (
                            <>
                              <Ban className="mr-2 h-3.5 w-3.5" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <CheckCircle className="mr-2 h-3.5 w-3.5" />
                              Activate
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => deleteAssignment.mutate(assignment.id)}
                          disabled={deleteAssignment.isPending}
                          className="text-red-600 focus:text-red-600"
                        >
                          <Trash2 className="mr-2 h-3.5 w-3.5" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
