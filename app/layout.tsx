import type { Metadata, Viewport } from 'next'
import { Montserrat, Open_Sans } from 'next/font/google'
import { headers } from 'next/headers'

import { getRestrictionConfig } from '@/actions/system-config'
import { Providers } from '@/providers/Providers'
import { Analytics } from '@vercel/analytics/next'
import { MaintenanceScreen } from '@/components/shared/MaintenanceScreen'

import './globals.css'

const montserrat = Montserrat({
  subsets: ['latin'],
  variable: '--font-montserrat',
})

const openSans = Open_Sans({
  subsets: ['latin'],
  variable: '--font-open-sans',
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'SPL Education & Training',
    template: '%s | SPL Education & Training',
  },
  description:
    'Master English with SPL Education & Training. Online English language training, IELTS preparation, corporate courses, and more.',
}

export const viewport: Viewport = {
  themeColor: '#4338ca',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

// Paths that should always bypass maintenance (admin, API, assets, maintenance page itself)
const maintenanceBypassPrefixes = ['/admin', '/api/', '/_next/', '/maintenance', '/login']

function normalizeIp(ip: string): string {
  const trimmed = ip.trim()
  if (trimmed === '::1' || trimmed === '[::1]' || trimmed === 'localhost') return '127.0.0.1'
  return trimmed
}

async function isMaintenanceMode(pathname: string): Promise<boolean> {
  // Never block bypass paths
  if (maintenanceBypassPrefixes.some((p) => pathname === p || pathname.startsWith(p))) {
    return false
  }

  try {
    const config = await getRestrictionConfig()
    if (!config.restrictEnabled) return false

    // Client IP is extracted in proxy.ts from request.ip / x-forwarded-for / x-real-ip
    const headersList = await headers()
    const clientIp = headersList.get('x-client-ip') ?? '127.0.0.1'

    if (config.whitelistedIps.map(normalizeIp).includes(normalizeIp(clientIp))) return false

    return true
  } catch {
    // Fail open — never block users due to a DB error
    return false
  }
}

const RootLayout = async ({
  children,
}: Readonly<{
  children: React.ReactNode
}>) => {
  const headersList = await headers()
  const pathname = headersList.get('x-pathname') ?? '/'

  const showMaintenance = await isMaintenanceMode(pathname)

  return (
    <html
      lang="en"
      className={`${montserrat.variable} ${openSans.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">
        {showMaintenance ? (
          <MaintenanceScreen />
        ) : (
          <Providers>{children}</Providers>
        )}
        <Analytics />
      </body>
    </html>
  )
}

export default RootLayout
