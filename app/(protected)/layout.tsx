'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { useRequireAuth } from '@/providers/AuthProvider'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

const ProtectedLayout = ({ children }: { children: React.ReactNode }) => {
  const { status } = useRequireAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login')
    }
  }, [status, router])

  if (status === 'loading' || status === 'unauthenticated') {
    return <LoadingSpinner />
  }

  // Tutor portal has its own sidebar layout — no Navbar/Footer wrapper needed
  const isTutorPortal = pathname.startsWith('/tutor/')
  if (isTutorPortal) {
    return <div className="flex min-h-screen flex-col">{children}</div>
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}

export default ProtectedLayout
