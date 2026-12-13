'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import type { ReactNode } from 'react'

import { useRequireAuth } from '@/providers/AuthProvider'

import { AdminSidebar } from '@/components/layout/AdminSidebar'
import { AdminTopBar } from '@/components/layout/AdminTopBar'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

const AdminLayout = ({ children }: { children: ReactNode }) => {
  const { status, isAuthorized, roleDashboard } = useRequireAuth(['admin'])
  const router = useRouter()

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login')
    } else if (status === 'authenticated' && !isAuthorized) {
      router.replace(roleDashboard)
    }
  }, [status, isAuthorized, roleDashboard, router])

  if (status === 'loading' || !isAuthorized) {
    return <LoadingSpinner />
  }

  return (
    <div className="flex min-h-screen flex-col bg-background md:h-screen md:flex-row">
      <AdminSidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <AdminTopBar />
        <main className="flex-1 overflow-y-auto">
          <div className="px-4 py-8 md:px-6 lg:px-10">{children}</div>
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
