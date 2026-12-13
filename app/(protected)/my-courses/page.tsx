'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { useSession } from '@/providers/AuthProvider'

import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'

import { mockProgrammes } from '@/services/mock-data/programmes'

const enrolledCourses = [
  { programme: mockProgrammes[0], progress: 72, startedAt: '2024-09-01' },
  { programme: mockProgrammes[1], progress: 45, startedAt: '2024-09-15' },
  { programme: mockProgrammes[2], progress: 15, startedAt: '2024-10-01' },
]

const MyCoursesPage = () => {
  const { session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login')
  }, [status, router])

  if (status === 'loading' || !session) return <LoadingSpinner />

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title="My Courses"
        description="View and continue your enrolled courses."
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'My Courses' }]}
      />
      <div className="mt-8 flex flex-col gap-4">
        {enrolledCourses.map(({ programme, progress, startedAt }) => (
          <Card key={programme.id} className="gap-0 py-0">
            <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-foreground">{programme.title}</h3>
                  <Badge variant="secondary">{programme.level}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Started{' '}
                  {new Date(startedAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <Progress value={progress} className="h-2 flex-1" />
                  <span className="text-sm font-medium text-primary">{progress}%</span>
                </div>
              </div>
              <Button size="sm" asChild>
                <Link href={`/programmes/${programme.slug}`}>Continue</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export default MyCoursesPage
