'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { useSession } from '@/providers/AuthProvider'
import { isAdminRole } from '@/lib/constants/permissions'
import { Plus } from 'lucide-react'

import { AssessmentLevel } from '@/components/dashboard/AssessmentLevel'
import { EnrollmentProgressCards } from '@/components/dashboard/EnrollmentProgressCards'
import { ProgressCard } from '@/components/dashboard/ProgressCard'
import { RecentPayments } from '@/components/dashboard/RecentPayments'
import { RecentPurchases } from '@/components/dashboard/RecentPurchases'
import { UpcomingSession } from '@/components/dashboard/UpcomingSession'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatsCard } from '@/components/shared/StatsCard'

import { mockProgrammes } from '@/services/mock-data/programmes'
import { Button } from '@/components/ui/button'

function LearnerDashboard({ userName }: { userName: string }) {
  const enrolledProgrammes = mockProgrammes.slice(0, 3)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title={`Welcome back, ${userName}`}
        description="Track your progress, upcoming sessions, and recent activity."
      />

      {/* TODO: Add real stats data once integrated */}
      {/* <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          icon={BookOpen}
          title="Enrolled Courses"
          value={3}
          trend="+1 this month"
          trendUp
        />
        <StatsCard icon={Clock} title="Hours Studied" value={47} trend="+12 this week" trendUp />
        <StatsCard icon={Award} title="Certificates" value={1} />
        <StatsCard icon={TrendingUp} title="Current Level" value="B2" trend="Up from B1" trendUp />
      </div> */}

      {/* TODO: Add real progress data and assessment levels once it integrated */}
      {/* <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="text-lg font-semibold text-foreground">Course Progress</h2>
          <div className="mt-4 flex flex-col gap-3">
            {enrolledProgrammes.map((p, i) => (
              <ProgressCard key={p.id} programme={p} progress={[72, 45, 15][i]} />
            ))}
          </div>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-foreground">Assessment Level</h2>
          <div className="mt-4">
            <AssessmentLevel />
          </div>
        </div>
      </div> */}

      {/* Programme Enrollment Progress */}
      <div className="mt-8">
        <EnrollmentProgressCards />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Upcoming Sessions</h2>
            <div className="flex gap-2">
              <Button asChild>
                <Link href="/sessions/request">
                  <Plus className="mr-2 h-4 w-4" />
                  Book Session
                </Link>
              </Button>
              <Link
                href="/my-sessions"
                className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                View All
              </Link>
            </div>
          </div>
          <div className="mt-4">
            <UpcomingSession />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Recent Payments</h2>
            <Link
              href="/payments"
              className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              View All
            </Link>
          </div>
          <div className="mt-4">
            <RecentPayments />
          </div>
        </div>
      </div>

    </div>
  )
}


function AdminDashboard({ userName }: { userName: string }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title={`Welcome back, ${userName}`}
        description="Manage sessions, users, and platform settings from the admin panel."
      />

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Recent Payments</h2>
          <div className="mt-4">
            <RecentPurchases />
          </div>
        </div>
      </div>
    </div>
  )
}

const DashboardPage = () => {
  const { session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login')
  }, [status, router])

  if (status === 'loading' || !session) return <LoadingSpinner />

  const userName = session.user.name

  // Admin takes priority over tutor (AC8: ADMIN who are also tutors see admin dashboard)
  if (isAdminRole(session.user.dbRole)) {
    return <AdminDashboard userName={userName} />
  }

  if (session.user.role === 'tutor') {
    router.replace('/tutor/dashboard')
    return <LoadingSpinner />
  }

  return <LearnerDashboard userName={userName} />
}

export default DashboardPage
