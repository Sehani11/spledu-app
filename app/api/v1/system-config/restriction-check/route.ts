import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

function safeParseIpList(value: string | null): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((ip): ip is string => typeof ip === 'string')
  } catch {
    return []
  }
}

export async function GET(request: Request) {
  try {
    const clientIp = request.headers.get('x-client-ip')?.trim() ?? ''

    const rows = await prisma.systemConfig.findMany({
      where: {
        key: {
          in: ['restrict_enabled', 'whitelist_ips'],
        },
      },
    })

    const restrictRaw = rows.find((r) => r.key === 'restrict_enabled')?.value ?? 'false'
    const whitelistRaw = rows.find((r) => r.key === 'whitelist_ips')?.value ?? '[]'

    const restrictEnabled = restrictRaw === 'true'
    const whitelistIps = safeParseIpList(whitelistRaw)
    const isWhitelisted = clientIp ? whitelistIps.includes(clientIp) : false

    return NextResponse.json({
      data: {
        restrictEnabled,
        isWhitelisted,
      },
    })
  } catch {
    // Fail-open behavior is handled by proxy.ts; this endpoint returns safe defaults.
    return NextResponse.json(
      {
        data: {
          restrictEnabled: false,
          isWhitelisted: false,
        },
      },
      { status: 200 }
    )
  }
}
