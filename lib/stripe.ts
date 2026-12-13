import Stripe from 'stripe'

let _stripe: Stripe | null = null;

/**
 * Returns a lazily-initialized Stripe client.
 * Throws if STRIPE_SECRET_KEY is not set — only called in gateway mode.
 */
export function getStripe(): Stripe {
  if (_stripe) return _stripe;

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "STRIPE_SECRET_KEY is required when NEXT_PUBLIC_PAYMENT_METHOD=payment_gateway"
    );
  }

  // No explicit apiVersion: use the version pinned by the installed SDK
  // (stripe@20.x), keeping types and runtime behaviour in sync.
  _stripe = new Stripe(secretKey);

  return _stripe;
}
