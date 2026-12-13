'use client'

import { useTheme } from 'next-themes'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'

import { logout } from '@/actions/auth'
import { useSession } from '@/providers/AuthProvider'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { NotificationBell } from '@/components/notifications/NotificationBell'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

import { cn } from '@/lib/utils'

import { AppVersion } from '../shared/AppVersion'
import Logo from '../shared/Logo'

const tutorLinks = [
  { href: '/tutor/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/tutor/sessions', label: 'Sessions', icon: Calendar },
  { href: '/tutor/availability', label: 'Availability', icon: Clock },
]

export const TutorSidebar = () => {
  const pathname = usePathname()
  const router = useRouter()
  const { session, signOut } = useSession()
  const [collapsed, setCollapsed] = useState(false)

  const avatarInitials =
    session?.user.avatar && session.user.avatar !== ''
      ? session.user.avatar
      : (session?.user.name
          .split(' ')
          .map((n: string) => n[0])
          .join('')
          .slice(0, 2)
          .toUpperCase() ?? '?')

  const handleSignOut = async () => {
    await signOut()
    logout().catch(() => {})
    toast.success('Signed out successfully')
    router.push('/')
  }

  const NavLinks = ({ mobile = false }: { mobile?: boolean }) => (
    <>
      {tutorLinks.map((link) => {
        const isActive = pathname === link.href || pathname.startsWith(link.href + '/')
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-secondary hover:text-white',
              !mobile && collapsed && 'justify-center px-2',
            )}
            title={!mobile && collapsed ? link.label : undefined}
          >
            <link.icon className="h-4 w-4 shrink-0" />
            {(mobile || !collapsed) && <span>{link.label}</span>}
          </Link>
        )
      })}
    </>
  )

  return (
    <>
      {/* ── Desktop sidebar ───────────────────────────────────────── */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen border-r border-border bg-card transition-all duration-200 md:flex md:flex-col',
          collapsed ? 'md:w-16' : 'md:w-56',
        )}
      >
        {/* Header */}
        <div className="flex h-16 items-center justify-between border-b border-border px-3">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <Logo classes="h-6" />
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        {/* Nav */}
        <nav className="flex flex-1 flex-col gap-1 p-2" aria-label="Tutor navigation">
          <NavLinks />
        </nav>

        <Separator />

        {/* Bottom links */}
        <div className="flex flex-col gap-1 p-2">
          <Link
            href="/"
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-white',
              collapsed && 'justify-center px-2',
            )}
            title={collapsed ? 'Back to Site' : undefined}
          >
            <House className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Back to Site</span>}
          </Link>
          {!collapsed && (
            <div className="px-3 py-1">
              <AppVersion />
            </div>
          )}
        </div>
      </aside>

      {/* ── Mobile top bar + drawer ────────────────────────────────── */}
      <div className="sticky top-0 z-50 flex h-14 items-center border-b border-border bg-card px-4 md:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open tutor menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-60 p-0">
            <div className="flex h-14 items-center gap-2 border-b border-border px-4">
              <Logo classes="h-6" />
            </div>
            <nav className="flex flex-col gap-1 p-2" aria-label="Tutor mobile navigation">
              <NavLinks mobile />
            </nav>
            <Separator />
            <div className="flex flex-col gap-1 p-2">
              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </SheetContent>
        </Sheet>

        <div className="ml-auto flex items-center gap-1">
          {session && <NotificationBell />}
          {session && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                      {avatarInitials}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end">
                <div className="flex items-center gap-2 p-2">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">{session.user.name}</p>
                    <p className="text-xs text-muted-foreground">{session.user.email}</p>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="cursor-pointer">
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </>
  )
}
