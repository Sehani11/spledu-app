/**
 * Compact, display-safe summary of the booking a gateway payment was for.
 *
 * Sessions are now created up front (PAYMENT_PENDING) and soft-deleted if the payment
 * fails/expires, so the booking details live on the (possibly soft-deleted) Session row —
 * we summarize that instead of a stored JSON intent. Used by the payments list to show the
 * learner/admin *what* a failed/abandoned payment tried to book.
 */
export interface BookingAttemptSummary {
  kind: "SESSION_REQUEST" | "TUTOR_BOOKING";
  /** Human-readable one-line summary, e.g. "Session on 1 Jul 2026 at 10:00 (1h)". */
  label: string;
  /** Number of sessions the booking would have created. */
  sessionCount: number;
}

function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return String(date);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Summarize the booking from its (possibly soft-deleted) session row, or null if none. */
export function summarizeSessionAttempt(
  session: {
    preferredDate: Date | string;
    preferredTime: string | null;
    hoursBooked: number | null;
  } | null
): BookingAttemptSummary | null {
  if (!session) return null;

  const parts = ["Session", `on ${formatDate(session.preferredDate)}`];
  if (session.preferredTime) parts.push(`at ${session.preferredTime}`);
  let label = parts.join(" ");
  if (session.hoursBooked) label += ` (${session.hoursBooked}h)`;

  return { kind: "SESSION_REQUEST", label, sessionCount: 1 };
}
