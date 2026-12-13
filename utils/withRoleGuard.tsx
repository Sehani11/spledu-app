'use client'

import { useRouter } from 'next/navigation'
import { type ComponentType, useEffect } from 'react'

import { useRequireAuth } from '@/providers/AuthProvider'
import type { UserRole } from '@/types'

import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

const withRoleGuard = <P extends object>(
  WrappedComponent: ComponentType<P>,
  allowedRoles: UserRole[],
) => {
  const GuardedComponent = (props: P) => {
    const router = useRouter()
    const { session, status, isAuthorized, roleDashboard } = useRequireAuth(allowedRoles)

    useEffect(() => {
      if (status === 'loading') return
      if (status === 'unauthenticated') {
        router.replace('/login')
      } else if (!isAuthorized) {
        router.replace(roleDashboard)
      }
    }, [status, isAuthorized, roleDashboard, router])

    if (status === 'loading') return <LoadingSpinner />
    if (!isAuthorized) return <LoadingSpinner />

    return <WrappedComponent {...props} />
  }

  GuardedComponent.displayName = `withRoleGuard(${WrappedComponent.displayName ?? WrappedComponent.name ?? 'Component'})`

  return GuardedComponent
}

export default withRoleGuard
