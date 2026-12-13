import { NextRequest } from "next/server";
import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";

/**
 * Returns the detected country code from the request.
 * On Vercel, uses the x-vercel-ip-country header.
 * On Cloudflare, uses cf-ipcountry.
 * In local dev, NEXT_PUBLIC_DEV_COUNTRY env var can override.
 */
export const GET = withErrorHandler(
  withRateLimit(async (request: NextRequest) => {
    const country =
      request.headers.get("x-vercel-ip-country") ||
      request.headers.get("cf-ipcountry") ||
      process.env.NEXT_PUBLIC_DEV_COUNTRY ||
      null;

    return successResponse({ country });
  })
);
