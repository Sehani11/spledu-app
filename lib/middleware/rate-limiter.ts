import { errorResponse } from "@/lib/api/api-response";
import type { RouteHandler } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

// Periodically clean up expired entries to prevent memory leaks
const CLEANUP_INTERVAL_MS = 60_000;
let lastCleanup = Date.now();

function cleanupExpiredEntries() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, entry] of rateLimitMap) {
    if (now > entry.resetTime) {
      rateLimitMap.delete(key);
    }
  }
}

interface RateLimitOptions {
  maxRequests?: number; // default: 60
  windowMs?: number; // default: 60000 (1 minute)
}

export function withRateLimit(
  handler: RouteHandler,
  options?: RateLimitOptions
): RouteHandler {
  const maxRequests = options?.maxRequests ?? 60;
  const windowMs = options?.windowMs ?? 60_000;

  return async (request, context) => {
    // Local dev / E2E run against `next dev` (NODE_ENV=development), where every
    // browser actor's compressed request bursts (page RSC + API + React Query
    // refetch/retry) trivially exceed the per-IP budget and would 429 the UI.
    // The limiter is a production safeguard; skip it in development so the dev
    // server and the E2E flows aren't throttled. Unit tests run under NODE_ENV
    // "test" (not "development"), so they still exercise the limiter.
    if (process.env.NODE_ENV === "development") {
      return handler(request, context);
    }

    cleanupExpiredEntries();

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const now = Date.now();
    const entry = rateLimitMap.get(ip);

    if (!entry || now > entry.resetTime) {
      rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
    } else if (entry.count >= maxRequests) {
      return errorResponse(
        ErrorCode.RATE_LIMITED,
        "Too many requests",
        "Too many requests. Please try again later.",
        429
      );
    } else {
      entry.count++;
    }

    return handler(request, context);
  };
}
