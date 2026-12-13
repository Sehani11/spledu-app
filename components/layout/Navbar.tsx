'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

import { logout } from '@/actions/auth'
import { useSession } from '@/providers/AuthProvider'
import {
  LayoutDashboard,
  LogOut,
  PhoneCallIcon,
  Settings,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { NotificationBell } from '@/components/notifications/NotificationBell'
import ThemeToggle from '@/components/shared/ThemeToggle'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

import { useConsultationConfig } from '@/hooks/api/use-consultation-config'

import { PERMISSIONS } from '@/lib/constants/permissions'

import Logo from '../shared/Logo'
import { MobileNav } from './MobileNav'

const basePublicLinks = [
  { href: '/programmes', label: 'Courses' },
  { href: '/consultation', label: 'Consultation' },
  //TODO: Add or remove later
  // { href: '/library', label: 'Library' },
  { href: '/academic-support', label: 'Academic Support' },
  { href: '/corporate-training', label: 'Corporate Training' },
  { href: '/assessment', label: 'Free Assessment' },
]

export const Navbar = () => {
  const pathname = usePathname()
  const router = useRouter()
  const { session, status, signOut, hasPermission } = useSession()
  const { data: consultationConfig } = useConsultationConfig()

  const publicLinks = basePublicLinks.map((link) =>
    link.href === '/consultation' &&
    (consultationConfig?.oneOnOneFree || consultationConfig?.groupFree)
      ? { ...link, label: 'Free Consultation' }
      : link,
  )

  const handleSignOut = async () => {
    await signOut()
    logout().catch(() => {})
    toast.success('Signed out successfully')
    router.push('/')
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between px-4 lg:px-8">
        <Link href="/">
          <Logo classes="h-6 lg:h-8" />
        </Link>
        <nav
          className="hidden body-text-sm items-center gap-1 lg:flex lg:flex-1 lg:justify-center"
          aria-label="Main navigation"
        >
          {publicLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-md px-3 py-2 transition-colors body-text-md ${
                pathname === link.href
                  ? 'bg-secondary text-white'
                  : 'text-muted-foreground hover:bg-secondary/30 hover:text-foreground'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/contact"
                  className={`rounded-md flex justify-center items-center h-9 w-9 transition-colors ${
                    pathname === '/contact'
                      ? 'bg-secondary text-white'
                      : 'text-muted-foreground hover:bg-secondary/40'
                  }`}
                >
                  <PhoneCallIcon className="h-4 w-4" />
                </Link>
              </TooltipTrigger>
              <TooltipContent>Contact Us</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <ThemeToggle />
          {status === 'authenticated' && session && <NotificationBell />}
          {status === 'authenticated' && session ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={session.user.avatar} alt={session.user.name} />
                    <AvatarFallback className="bg-primary body-text-xs text-primary-foreground">
                      {session.user.avatar && session.user.avatar !== ''
                        ? session.user.avatar
                        : session.user.name
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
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

                {/* Admin */}
                {hasPermission(PERMISSIONS.ADMIN_PANEL_ACCESS) && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/admin" className="cursor-pointer">
                        <Settings className="mr-2 h-4 w-4" />
                        Admin Panel
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/profile" className="cursor-pointer">
                        <User className="mr-2 h-4 w-4" />
                        Profile
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}

                {/* Tutor */}
                {hasPermission(PERMISSIONS.TUTOR_DASHBOARD_ACCESS) &&
                  !hasPermission(PERMISSIONS.ADMIN_PANEL_ACCESS) && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link href="/tutor/dashboard" className="cursor-pointer">
                          <LayoutDashboard className="mr-2 h-4 w-4" />
                          Tutor Portal
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/profile" className="cursor-pointer">
                          <User className="mr-2 h-4 w-4" />
                          Profile
                        </Link>
                      </DropdownMenuItem>
                    </>
                  )}

                {/* Learner */}
                {!hasPermission(PERMISSIONS.ADMIN_PANEL_ACCESS) &&
                  !hasPermission(PERMISSIONS.TUTOR_DASHBOARD_ACCESS) && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link href="/dashboard" className="cursor-pointer">
                          <LayoutDashboard className="mr-2 h-4 w-4" />
                          Dashboard
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/profile" className="cursor-pointer">
                          <User className="mr-2 h-4 w-4" />
                          Profile
                        </Link>
                      </DropdownMenuItem>
                    </>
                  )}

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
          ) : (
            <div className="hidden text-body-sm items-center gap-2 sm:flex">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">Sign In</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/register">Get Started</Link>
              </Button>
            </div>
          )}
          <div className="lg:hidden">
            <MobileNav />
          </div>
        </div>
      </div>
    </header>
  )
}
