/**
 * Framework-free classification of errors thrown while creating a Stripe Checkout
 * Session, so route handlers can turn a known, user-recoverable Stripe rejection into a
 * clean 4xx instead of a generic 500 — and so the mapping is unit-testable without the
 * Next.js route/middleware harness.
 */

export interface CheckoutErrorInfo {
  /** Stable case the caller maps to a user-facing message. */
  code: "amount_too_small" | "invalid_request";
  /** Stripe's own message (for logs / the internal error string). */
  message: string;
}

/**
 * Classify a thrown Stripe error from `checkout.sessions.create`. Returns:
 *   • `{ code: "amount_too_small" }` when the total is below Stripe's minimum charge,
 *   • `{ code: "invalid_request" }` for any other Stripe request-validation error,
 *   • `null` when it isn't a Stripe request error (the caller should rethrow → 500).
 */
export function classifyStripeCheckoutError(err: unknown): CheckoutErrorInfo | null {
  if (!err || typeof err !== "object") return null;
  const e = err as { type?: string; code?: string; message?: string };
  if (e.type !== "StripeInvalidRequestError") return null;
  return {
    code: e.code === "amount_too_small" ? "amount_too_small" : "invalid_request",
    message: e.message ?? "Stripe rejected the checkout request",
  };
}
