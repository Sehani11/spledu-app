import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import { isAdminRole } from '@/lib/constants/permissions'

const protectedPaths = ['/dashboard', '/my-courses', '/my-sessions', '/profile', '/admin', '/tutor']
const adminPaths = ['/admin']
const tutorPaths = ['/tutor']
const authPaths = ['/login', '/register', '/forgot-password']

// TODO: Remove these blocked paths once the pages are ready
const blockedAdminPaths = ['/admin/subscriptions', '/admin/content']

// TODO: Remove once My Courses (self-paced content delivery) is implemented
const blockedUserPaths = ['/my-courses']

function normalizeDbRole(role: unknown): string {
  return typeof role === 'string' ? role.toUpperCase() : ''
}

function isTutorRole(role: unknown): boolean {
  return normalizeDbRole(role) === 'TUTOR'
}

function getRoleDashboard(role: unknown): string {
  if (isAdminRole(normalizeDbRole(role))) return '/admin'
  if (isTutorRole(role)) return '/tutor/dashboard'
  return '/dashboard'
}

function normalizeIp(ip: string): string {
  const trimmed = ip.trim()
  if (trimmed === '::1' || trimmed === '[::1]' || trimmed === 'localhost') return '127.0.0.1'
  return trimmed
}

function getClientIp(request: NextRequest): string {
  // 1. x-forwarded-for — set by reverse proxies / load balancers / Vercel
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return normalizeIp(forwarded.split(',')[0])

  // 2. x-real-ip — set by nginx and similar
  const realIp = request.headers.get('x-real-ip')
  if (realIp) return normalizeIp(realIp)

  // 3. Fallback for local development (no proxy in front)
  return '127.0.0.1'
}

export const proxy = async (request: NextRequest) => {
  const pathname = request.nextUrl.pathname
  const clientIp = getClientIp(request)

  // Refresh Supabase auth session on every request
  // Fail-open: if Supabase is unreachable, let the request through
  // (client-side auth guards and API middleware provide secondary protection)
  let response: NextResponse
  let user: import('@supabase/supabase-js').User | null = null

  try {
    const result = await updateSession(request)
    response = result.response
    user = result.user
  } catch {
    // Supabase unreachable — pass through to avoid total site failure
    const res = NextResponse.next({ request })
    res.headers.set('x-pathname', pathname)
    res.headers.set('x-client-ip', clientIp)
    return res
  }

  const path = pathname

  // Block pages that are not yet ready — redirect to 404
  if (blockedAdminPaths.some(p => path.startsWith(p)) || blockedUserPaths.some(p => path.startsWith(p))) {
    return NextResponse.rewrite(new URL('/not-found', request.url))
  }

  const isProtected = protectedPaths.some(p => path.startsWith(p))
  const isAdmin = adminPaths.some(p => path.startsWith(p))
  const isTutor = tutorPaths.some(p => path.startsWith(p))
  const isAuth = authPaths.some(p => path.startsWith(p))

  // Redirect unauthenticated users away from protected routes
  if (isProtected && !user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Redirect non-admin users away from admin routes
  if (isAdmin && user) {
    const role = (user.user_metadata?.role as string) ?? ''
    if (!isAdminRole(normalizeDbRole(role))) {
      return NextResponse.redirect(new URL(getRoleDashboard(role), request.url))
    }
  }

  // Redirect non-tutor users away from tutor routes
  if (isTutor && user) {
    const role = (user.user_metadata?.role as string) ?? ''
    if (!isTutorRole(role)) {
      return NextResponse.redirect(new URL(getRoleDashboard(role), request.url))
    }
  }

  // Redirect authenticated users away from auth pages
  if (isAuth && user) {
    const role = (user.user_metadata?.role as string) ?? ''
    const redirectTo = getRoleDashboard(role)
    return NextResponse.redirect(new URL(redirectTo, request.url))
  }

  // Forward pathname and client IP to server components for maintenance check
  response.headers.set('x-pathname', pathname)
  response.headers.set('x-client-ip', clientIp)
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
