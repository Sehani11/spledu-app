'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'

import { logout } from '@/actions/auth'
import { useSession } from '@/providers/AuthProvider'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { WithPermission } from '@/components/shared/WithPermission'
import { useConsultationConfig } from '@/hooks/api/use-consultation-config'
import { GraduationCap, LogOut, Mail, Menu } from 'lucide-react'
import { toast } from 'sonner'

import ThemeToggle from '@/components/shared/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

const baseNavLinks = [
  { href: '/', label: 'Home' },
  { href: '/programmes', label: 'Courses' },
  { href: '/consultation', label: 'Consultation' },
  // TODO: Add or remove later
  // { href: '/library', label: 'Library' },
  { href: '/academic-support', label: 'Academic Support' },
  { href: '/corporate-training', label: 'Corporate Training' },
  { href: '/assessment', label: 'Free Assessment' },
]

export const MobileNav = () => {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const { session, status, signOut } = useSession()
  const { data: consultationConfig } = useConsultationConfig()

  const navLinks = baseNavLinks.map((link) =>
    link.href === '/consultation' && (consultationConfig?.oneOnOneFree || consultationConfig?.groupFree)
      ? { ...link, label: 'Free Consultation' }
      : link
  )

  const handleSignOut = async () => {
    setOpen(false)
    await signOut()
    logout().catch(() => {})
    toast.success('Signed out successfully')
    router.push('/')
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 p-0">
        <div className="flex h-16 items-center gap-2 border-b border-border px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <GraduationCap className="h-5 w-5 text-primary-foreground" />
          </div>
          <SheetTitle className="body-text-lg font-bold tracking-tight">
            SPL Education & Training
          </SheetTitle>
        </div>
        <nav className="flex flex-col gap-1 p-4" aria-label="Mobile navigation">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2 rounded-md px-3 py-2.5 body-text-sm font-medium transition-colors ${
                pathname === link.href
                  ? 'bg-secondary text-white'
                  : 'text-muted-foreground hover:bg-secondary hover:text-white'
              }`}
            >
              {link.href === '/contact' && <Mail className="h-4 w-4" />}
              {link.label}
            </Link>
          ))}
        </nav>
        <Separator />
        <div className="flex flex-col gap-2 p-4">
          {status === 'authenticated' && session ? (
            <>
              <Button variant="outline" className="w-full text-destructive" onClick={handleSignOut}>
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" className="w-full" asChild>
                <Link href="/login" onClick={() => setOpen(false)}>Sign In</Link>
              </Button>
              <Button className="w-full" asChild>
                <Link href="/register" onClick={() => setOpen(false)}>Get Started</Link>
              </Button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
