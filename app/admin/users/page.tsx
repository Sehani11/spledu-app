'use client'

import { useState } from 'react'

import type { User } from '@/types'
import { Ban, CheckCircle, Eye, MoreHorizontal, Pencil, Shield } from 'lucide-react'
import { toast } from 'sonner'

import UserEditDialog from '@/components/admin/users/UserEditDialog'
import UserViewDialog from '@/components/admin/users/UserViewDialog'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { TablePagination } from '@/components/shared/TablePagination'
import { TableSearchInput } from '@/components/shared/TableSearchInput'
import { TableRefreshButton } from '@/components/shared/TableRefreshButton'
import { SortableTableHead } from '@/components/shared/SortableTableHead'
import UserBadge from '@/components/shared/UserBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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

import { useDebounce } from '@/hooks/useDebounce'
import { useToggleUserStatus, useUsers } from '@/hooks/useUsers'

import { PAGE_SIZE } from '@/lib/constants/pagination'

const AdminUsersPage = () => {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [editUser, setEditUser] = useState<User | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [viewUser, setViewUser] = useState<User | null>(null)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)

  const debouncedSearch = useDebounce(search, 400)
  const toggleStatus = useToggleUserStatus()

  const { data, isLoading, refetch, isFetching } = useUsers({
    search: debouncedSearch,
    role: roleFilter,
    page,
    pageSize: PAGE_SIZE,
    sortOrder,
  })

  const users = data?.items ?? []
  const pagination = data?.pagination

  const handleSearchChange = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const handleRoleChange = (value: string) => {
    setRoleFilter(value)
    setPage(1)
  }

  if (isLoading) return <LoadingSpinner />

  const handleStatusToggle = (userId: string, current: 'active' | 'deactivated') => {
    toggleStatus.mutate(userId, {
      onSuccess: () => toast.success(`User ${current === 'active' ? 'deactivated' : 'activated'}`),
      onError: () => toast.error('Failed to update user status'),
    })
  }

  const handleEdit = (user: User) => {
    setEditUser(user)
    setDialogOpen(true)
  }

  const handleView = (user: User) => {
    setViewUser(user)
    setViewDialogOpen(true)
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Users</h1>
        <p className="mt-1 text-muted-foreground">Manage platform users and their roles.</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-lg">All Users ({pagination?.total ?? 0})</CardTitle>
            <div className="flex flex-col gap-3 sm:flex-row items-center">
              <TableSearchInput
                value={search}
                onChange={handleSearchChange}
                placeholder="Search users..."
              />
              <Select value={roleFilter} onValueChange={handleRoleChange}>
                <SelectTrigger className="w-full sm:w-36">
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="tutor">Tutor</SelectItem>
                  <SelectItem value="learner">Learner</SelectItem>
                </SelectContent>
              </Select>
              <TableRefreshButton
                onRefetch={refetch}
                isFetching={isFetching}
                title="Reload users"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Subscription</TableHead>
                  <SortableTableHead
                    label="Joined"
                    sortOrder={sortOrder}
                    onToggle={() => setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
                    className="font-semibold text-xs uppercase"
                  />
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                      No users found.
                    </TableCell>
                  </TableRow>
                )}
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                          {user.avatar}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{user.name}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <UserBadge role={user.role} />
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.status === 'active' ? 'active' : 'destructive'}>
                        {user.status === 'active' ? (
                          <CheckCircle className="mr-1 h-3 w-3" />
                        ) : (
                          <Ban className="mr-1 h-3 w-3" />
                        )}
                        {user.status === 'active' ? 'Active' : 'Deactivated'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.subscription ?? '—'}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(user.joinedAt).toLocaleDateString()}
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
                          <DropdownMenuItem onClick={() => handleView(user)}>
                            <Eye className="mr-2 h-3.5 w-3.5" />
                            View User
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEdit(user)}>
                            <Pencil className="mr-2 h-3.5 w-3.5" />
                            Edit User
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleStatusToggle(user.id, user.status)}
                          >
                            {user.status === 'active' ? (
                              <>
                                <Ban className="mr-2 h-3.5 w-3.5" />
                                Deactivate User
                              </>
                            ) : (
                              <>
                                <CheckCircle className="mr-2 h-3.5 w-3.5" />
                                Activate User
                              </>
                            )}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={pagination?.page ?? 1}
            pageCount={pagination?.pageCount ?? 1}
            from={pagination ? (pagination.page - 1) * pagination.pageSize + 1 : 0}
            to={pagination ? Math.min(pagination.page * pagination.pageSize, pagination.total) : 0}
            total={pagination?.total ?? 0}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <UserEditDialog user={editUser} open={dialogOpen} onOpenChange={setDialogOpen} />
      <UserViewDialog user={viewUser} open={viewDialogOpen} onOpenChange={setViewDialogOpen} />
    </div>
  )
}

export default AdminUsersPage
