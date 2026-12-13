/**
 * Server-side country detection from request headers.
 * On Vercel, uses the x-vercel-ip-country header.
 * On Cloudflare, uses cf-ipcountry.
 * In local dev, NEXT_PUBLIC_DEV_COUNTRY env var can override.
 *
 * Mirrors the logic in /api/v1/geo so server routes (e.g. Stripe checkout)
 * never have to trust a client-supplied country.
 */
export function getCountryFromHeaders(headers: Headers): string | null {
  return (
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    process.env.NEXT_PUBLIC_DEV_COUNTRY ||
    null
  );
}
