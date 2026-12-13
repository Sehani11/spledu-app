import { NextRequest, NextResponse } from 'next/server'
import { errorResponse } from '@/lib/api/api-response'
import { ErrorCode } from '@/lib/api/error-codes'
import { getGCSClient, GCS_BUCKET_NAME } from '@/lib/gcs/client'

// Public media proxy — resolves a GCS object path to a short-lived signed URL
// and redirects the browser to it. The stored URL (/api/v1/media/...) never expires.

const rateLimitMap = new Map<string, { count: number; resetTime: number }>()
const MAX_REQUESTS = 60
const WINDOW_MS = 60_000

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(ip)
  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + WINDOW_MS })
    return true
  }
  if (entry.count >= MAX_REQUESTS) return false
  entry.count++
  return true
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
    if (!checkRateLimit(ip)) {
      return errorResponse(ErrorCode.RATE_LIMITED, 'Too many requests', 'Too many requests. Please try again later.', 429)
    }

    const { path } = await params

    if (!path || path.length === 0) {
      return errorResponse(ErrorCode.NOT_FOUND, 'Missing path', 'No file path specified.', 404)
    }

    const gcsPath = path.join('/')
    const storage = getGCSClient()
    const file = storage.bucket(GCS_BUCKET_NAME).file(gcsPath)

    const [exists] = await file.exists()
    if (!exists) {
      return errorResponse(ErrorCode.NOT_FOUND, 'File not found', 'The requested file does not exist.', 404)
    }

    const [signedUrl] = await file.getSignedUrl({
      action: 'read',
      expires: Date.now() + 60 * 60 * 1000, // 1 hour
      version: 'v4',
    })

    return NextResponse.redirect(signedUrl, 302)
  } catch (error) {
    console.error('Media route error:', error)
    return errorResponse(ErrorCode.INTERNAL_ERROR, 'An unexpected error occurred', 'Something went wrong. Please try again later.', 500)
  }
}
