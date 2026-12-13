export type PaymentMethodConfig = "manual" | "payment_gateway";

/**
 * Returns the configured payment method.
 * Reads from NEXT_PUBLIC_PAYMENT_METHOD env var; defaults to "manual".
 */
export function getPaymentMethod(): PaymentMethodConfig {
  const method = process.env.NEXT_PUBLIC_PAYMENT_METHOD;
  if (method === "payment_gateway") return "payment_gateway";
  return "manual";
}

/**
 * Whether the system is configured to use a payment gateway (e.g. Stripe).
 */
export function isPaymentGateway(): boolean {
  return getPaymentMethod() === "payment_gateway";
}

/**
 * Default currency used throughout the platform.
 */
export const DEFAULT_CURRENCY = "GBP";

/**
 * Hourly rate for general (non-programme) sessions in GBP.
 * Total fee = rate × hours booked.
 * Reads from NEXT_PUBLIC_GENERAL_SESSION_HOURLY_RATE; defaults to 0.
 */
export function getGeneralSessionFee(): number {
  const raw = process.env.NEXT_PUBLIC_GENERAL_SESSION_HOURLY_RATE;
  const parsed = parseFloat(raw ?? "0");
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Hourly rate for general (non-programme) sessions in LKR (Sri Lanka).
 * Total fee = rate × hours booked.
 * Reads from NEXT_PUBLIC_GENERAL_SESSION_LK_HOURLY_RATE; returns null if not set.
 */
export function getGeneralSessionLKFee(): number | null {
  const raw = process.env.NEXT_PUBLIC_GENERAL_SESSION_LK_HOURLY_RATE;
  if (!raw) return null;
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : null;
}
