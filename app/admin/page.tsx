'use client'

import { CreditCard, TrendingUp, Users } from 'lucide-react'

import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { StatsCard } from '@/components/shared/StatsCard'
import UserBadge from '@/components/shared/UserBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

import { usePaymentStats } from '@/hooks/api/use-payments'
import { useSubscriptions } from '@/hooks/useSubscriptions'
import { useUsers } from '@/hooks/useUsers'
import { useProgrammes } from '@/hooks/api/use-programmes'

const AdminOverviewPage = () => {
  const { data: usersData, isLoading: usersLoading } = useUsers({ page: 1, pageSize: 10 })
  const { data: programmes, isLoading: programmesLoading } = useProgrammes()
  const { data: paymentStats, isLoading: statsLoading } = usePaymentStats()

  if (usersLoading || programmesLoading || statsLoading) {
    return <LoadingSpinner />
  }

  const revenues = paymentStats?.revenues ?? { 'GBP': 0 }
  const activeSubscriptions = programmes?.filter((s) => s.isActive).length ?? 0
  const totalUsers = usersData?.pagination?.total ?? 0
  const recentUsers = usersData?.items ?? []

  const revenueDisplay = (
    <div className="flex flex-col">
      {Object.entries(revenues)
        .sort((a, b) => (a[0] === 'GBP' ? -1 : 1)) // ensure GBP is first
        .map(([currency, amount], index) => {
          if (currency === 'GBP') {
            return (
              <span key={currency} className="text-foreground">
                £{amount.toLocaleString()}
              </span>
            )
          }
          if (currency === 'LKR') {
            return (
              <span key={currency} className="text-foreground mt-1">
                LKR {amount.toLocaleString()}
              </span>
            )
          }
          return (
            <span key={currency} className="text-sm font-medium text-muted-foreground mt-1">
              {currency} {amount.toLocaleString()}
            </span>
          )
        })}
    </div>
  )

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Admin Overview</h1>
        <p className="mt-1 text-muted-foreground">Monitor platform activity and key metrics.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatsCard title="Total Users" value={totalUsers} icon={Users} />
        <StatsCard title="Active Courses" value={activeSubscriptions} icon={TrendingUp} />
        <StatsCard
          title="Total Revenue"
          value={revenueDisplay}
          icon={CreditCard}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-1">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              {recentUsers.slice(0, 5).map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between rounded-lg border border-border p-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                      {user.avatar}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <UserBadge role={user.role} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default AdminOverviewPage
