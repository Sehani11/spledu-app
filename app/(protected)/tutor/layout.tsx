'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

import { useRequireAuth } from '@/providers/AuthProvider'
import { TutorSidebar } from '@/components/layout/TutorSidebar'
import { TutorTopBar } from '@/components/layout/TutorTopBar'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

const TutorLayout = ({ children }: { children: ReactNode }) => {
  const { status, isAuthorized, roleDashboard } = useRequireAuth(['tutor'])
  const router = useRouter()

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login')
    if (status === 'authenticated' && !isAuthorized) router.replace(roleDashboard)
  }, [status, isAuthorized, roleDashboard, router])

  if (status === 'loading' || !isAuthorized) return <LoadingSpinner />

  return (
    <div className="flex min-h-screen flex-col bg-background md:h-screen md:flex-row">
      <TutorSidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <TutorTopBar />
        <main className="flex-1 overflow-y-auto px-4 py-8 md:px-6 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  )
}

export default TutorLayout
