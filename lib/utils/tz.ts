/**
 * Shared timezone utilities for SYSTEM_TIMEZONE-aware date/time formatting.
 *
 * All session times are stored as UTC in the database.
 * When displaying to users, all times are shown in SYSTEM_TIMEZONE so that
 * everyone interacting with the system sees a consistent, acknowledged timezone.
 *
 * Configure via environment variables:
 *   SYSTEM_TIMEZONE            — server-side (API routes, services)
 *   NEXT_PUBLIC_SYSTEM_TIMEZONE — client-side (React components) — must match
 */

/** Returns the configured IANA timezone string (server or client). */
export function getSystemTimezone(): string {
  return (
    process.env.NEXT_PUBLIC_SYSTEM_TIMEZONE ??
    process.env.SYSTEM_TIMEZONE ??
    "Europe/London"
  );
}

/**
 * Formats a UTC date as a long localised date string in SYSTEM_TIMEZONE.
 * e.g. "Wednesday, 16 March 2026"
 */
export function formatSessionDateLong(
  utcDate: Date | string,
  tz?: string
): string {
  const timezone = tz ?? getSystemTimezone();
  return new Date(utcDate).toLocaleDateString("en-GB", {
    timeZone: timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Formats a UTC date as a short localised date string in SYSTEM_TIMEZONE.
 * e.g. "16 Mar 2026"
 */
export function formatSessionDateShort(
  utcDate: Date | string,
  tz?: string
): string {
  const timezone = tz ?? getSystemTimezone();
  return new Date(utcDate).toLocaleDateString("en-GB", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Returns the IANA timezone label for display.
 * e.g. "Europe/London", "Asia/Colombo", "America/New_York".
 */
export function getTimezoneAbbr(tz?: string): string {
  return tz ?? getSystemTimezone();
}

/**
 * Appends the timezone abbreviation to a HH:mm time string.
 * e.g. "14:30" → "14:30 IST"
 */
export function formatSessionTime(time: string, tz?: string): string {
  return `${time} ${getTimezoneAbbr(tz)}`;
}
