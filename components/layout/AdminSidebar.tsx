'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'

import { logout } from '@/actions/auth'
import { useSession } from '@/providers/AuthProvider'
import {
  Bell,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  // FileText, // TODO: restore when Content page is re-enabled
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  Settings2,
  User,
  UserCog,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'

import { NotificationBell } from '@/components/notifications/NotificationBell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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

const adminLinks = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/programmes', label: 'Courses', icon: BookOpen },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/sessions', label: 'Sessions', icon: Calendar },
  { href: '/admin/tutor-assignments', label: 'Tutor Assignments', icon: UserCog },
  // TODO: Uncomment when Subscriptions page is ready
  // { href: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
  // TODO: Uncomment when Content management page is ready
  // { href: '/admin/content', label: 'Content', icon: FileText },
  { href: '/admin/email-templates', label: 'Email Templates', icon: Mail },
  { href: '/admin/assessment-builder', label: 'CEFR Assessment Builder', icon: ClipboardList },
  { href: '/admin/system-config', label: 'System Config', icon: Settings2 },
]

export const AdminSidebar = () => {
  const pathname = usePathname()
  const router = useRouter()
  const { session, signOut } = useSession()
  const [collapsed, setCollapsed] = useState(false)
  const avatarInitials = session?.user.name
    ? session.user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'A'

  const handleSignOut = async () => {
    await signOut()
    logout().catch(() => {})
    toast.success('Signed out successfully')
    router.push('/')
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen border-r border-border bg-card transition-all duration-200 md:flex md:flex-col',
          collapsed ? 'md:w-16' : 'md:w-64',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <Logo classes="h-6" />
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-2" aria-label="Admin navigation">
          {adminLinks.map((link) => {
            const isActive = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 body-text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-secondary hover:text-white',
                  collapsed && 'justify-center px-2',
                )}
                title={collapsed ? link.label : undefined}
              >
                <link.icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{link.label}</span>}
              </Link>
            )
          })}
        </nav>
        <Separator />
        <div className="p-2">
          <Link
            href="/"
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2.5 body-text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-white',
              collapsed && 'justify-center px-2',
            )}
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Back to Site</span>}
          </Link>
          {!collapsed && (
            <div className="px-3 py-1">
              <AppVersion />
            </div>
          )}
        </div>
      </aside>

      {/* Mobile drawer */}
      <div className="sticky top-0 z-50 flex h-14 items-center border-b border-border bg-card px-4 md:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open admin menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <div className="flex h-14 items-center gap-2 border-b border-border px-4">
              <Logo classes="h-6" />
              <SheetTitle className="body-text-sm font-bold">Admin Panel</SheetTitle>
            </div>
            <nav className="flex flex-col gap-1 p-2" aria-label="Admin mobile navigation">
              {adminLinks.map((link) => {
                const isActive = pathname === link.href
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      'flex items-center gap-3 rounded-md px-3 py-2.5 body-text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-secondary hover:text-white',
                    )}
                  >
                    <link.icon className="h-4 w-4" />
                    <span>{link.label}</span>
                  </Link>
                )
              })}
            </nav>
            <Separator />
            <div className="p-2">
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left body-text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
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
                    <AvatarImage src={session.user.avatar} alt={session.user.name} />
                    <AvatarFallback className="bg-primary body-text-xs text-primary-foreground">
                      {avatarInitials}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end">
                <div className="flex items-center gap-2 p-2">
                  <div className="flex flex-col space-y-1">
                    <p className="body-text-sm font-medium">{session.user.name}</p>
                    <p className="body-text-xs text-muted-foreground">{session.user.email}</p>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="cursor-pointer">
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/admin" className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4" />
                    Admin Panel
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="cursor-pointer text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4 text-destructive" />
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
