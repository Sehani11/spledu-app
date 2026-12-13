/**
 * Client-safe session helpers.
 * No Prisma or server-only imports — safe for use in React components.
 */

/**
 * Combine a preferred date and time into a single UTC Date.
 * Accepts both Date objects and ISO date strings (from API responses).
 */
export function getSessionDateTimeUTC(
  preferredDate: string | Date,
  preferredTime: string
): Date {
  const [hours, minutes] = preferredTime.split(":").map(Number);
  const dt = new Date(preferredDate);
  dt.setUTCHours(hours, minutes, 0, 0);
  return dt;
}

/**
 * Returns true if the current time falls within the join window:
 * 30 minutes before to 2 hours after the session start time.
 */
export function isInJoinWindow(
  preferredDate: string | Date,
  preferredTime: string
): boolean {
  const sessionDT = getSessionDateTimeUTC(preferredDate, preferredTime);
  const now = Date.now();
  const thirtyMinBefore = sessionDT.getTime() - 30 * 60 * 1000;
  const twoHoursAfter = sessionDT.getTime() + 2 * 60 * 60 * 1000;
  return now >= thirtyMinBefore && now <= twoHoursAfter;
}

/**
 * Returns true if the session datetime is in the future (upcoming).
 */
export function isUpcomingSession(
  preferredDate: string | Date,
  preferredTime: string
): boolean {
  const sessionDT = getSessionDateTimeUTC(preferredDate, preferredTime);
  return sessionDT.getTime() > Date.now();
}
