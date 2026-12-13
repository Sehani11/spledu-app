'use client'

import { useState } from 'react'

import { AlertTriangle, CreditCard, MoreHorizontal, TrendingUp, Users, XCircle } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { StatsCard } from '@/components/shared/StatsCard'
import { TableSearchInput } from '@/components/shared/TableSearchInput'
import { TableRefreshButton } from '@/components/shared/TableRefreshButton'
import { SortableTableHead } from '@/components/shared/SortableTableHead'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { useCancelSubscription, useSubscriptions } from '@/hooks/useSubscriptions'
import { useDebounce } from '@/hooks/useDebounce'

const AdminSubscriptionsPage = () => {
  const [search, setSearch] = useState('')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const debouncedSearch = useDebounce(search, 400)

  const { data: subscriptions, isLoading, refetch, isFetching } = useSubscriptions({
    search: debouncedSearch,
    sortOrder,
  })
  const cancelSub = useCancelSubscription()
  const [cancelId, setCancelId] = useState<string | null>(null)

  if (isLoading) return <LoadingSpinner />

  const subs = subscriptions ?? []
  const active = subs.filter((s) => s.status === 'active').length
  const cancelled = subs.filter((s) => s.status === 'cancelled').length
  const expired = subs.filter((s) => s.status === 'expired').length
  const mrr = subs
    .filter((s) => s.status === 'active' && s.billingCycle === 'monthly')
    .reduce((sum, s) => sum + s.amount, 0)

  const handleCancel = () => {
    if (!cancelId) return
    cancelSub.mutate(cancelId, {
      onSuccess: () => {
        toast.success('Subscription cancelled')
        setCancelId(null)
      },
    })
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Subscriptions</h1>
        <p className="mt-1 text-muted-foreground">Manage active subscriptions and billing.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard title="Active" value={active} icon={Users} description="Current subscribers" />
        <StatsCard
          title="MRR"
          value={`£${mrr.toLocaleString()}`}
          icon={TrendingUp}
          description="Monthly recurring"
        />
        <StatsCard
          title="Cancelled"
          value={cancelled}
          icon={CreditCard}
          description="This period"
        />
        <StatsCard
          title="Expired"
          value={expired}
          icon={AlertTriangle}
          description="Needs renewal"
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-lg">All Subscriptions</CardTitle>
            <div className="flex flex-col gap-3 sm:flex-row items-center">
              <TableSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search subscriptions..."
              />
              <TableRefreshButton
                onRefetch={refetch}
                isFetching={isFetching}
                title="Reload subscriptions"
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
                  <TableHead>Plan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Billing</TableHead>
                  <TableHead>Amount</TableHead>
                  <SortableTableHead
                    label="Period"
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
                {subs.map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell className="font-medium text-foreground">{sub.userName}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{sub.plan}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          sub.status === 'active'
                            ? 'default'
                            : sub.status === 'cancelled'
                              ? 'destructive'
                              : 'outline'
                        }
                      >
                        {sub.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground capitalize">
                      {sub.billingCycle}
                    </TableCell>
                    <TableCell className="font-medium">£{sub.amount}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(sub.startDate).toLocaleDateString()} –{' '}
                      {new Date(sub.endDate).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {sub.status === 'active' && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => setCancelId(sub.id)}
                              className="text-destructive"
                            >
                              <XCircle className="mr-2 h-3.5 w-3.5" />
                              Cancel Subscription
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!cancelId}
        onOpenChange={(open) => !open && setCancelId(null)}
        title="Cancel Subscription"
        description="Are you sure you want to cancel this subscription? This action cannot be undone."
        onConfirm={handleCancel}
        confirmLabel="Cancel Subscription"
        destructive
      />
    </div>
  )
}

export default AdminSubscriptionsPage
