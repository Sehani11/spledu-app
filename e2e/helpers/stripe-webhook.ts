import Stripe from "stripe";
import type { APIRequestContext, APIResponse } from "@playwright/test";

// Drives the Stripe side of the E2E payment race against the REAL running app:
//   • createTestCharge      — a real, refundable test-mode PaymentIntent so the
//                             app's auto-refund actually hits Stripe.
//   • deliverCheckoutCompleted — a signature-valid `checkout.session.completed`
//                             webhook POSTed to the app, exactly as Stripe would,
//                             so handleStripePaymentSuccess + fulfillPaidBooking
//                             run for real (no hosted Stripe Checkout page to
//                             automate).
//
// Test mode only: needs STRIPE_SECRET_KEY (test) + STRIPE_WEBHOOK_SECRET, which
// playwright.config.ts loads from .env.

function stripe(): Stripe {
  // Bound the network call so a slow/blocked Stripe request can't hang a test to its
  // full timeout (the SDK's default is 80s with no hard cap across retries).
  return new Stripe(process.env.STRIPE_SECRET_KEY!, { timeout: 20_000, maxNetworkRetries: 2 });
}

/** True when both Stripe test keys are present, so the race steps can run. */
export function stripeTestReady(): boolean {
  return !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET;
}

/**
 * Create and confirm a real test-mode PaymentIntent (a succeeded, refundable
 * charge) and return its id. The app stores this on the payment via the webhook,
 * so the later auto-refund refunds a charge that genuinely exists in Stripe.
 */
export async function createTestCharge(amountMinor: number, currency: string): Promise<string> {
  const pi = await stripe().paymentIntents.create({
    amount: amountMinor,
    currency: currency.toLowerCase(),
    payment_method: "pm_card_visa",
    confirm: true,
    automatic_payment_methods: { enabled: true, allow_redirects: "never" },
  });
  return pi.id;
}

/**
 * Build, sign, and POST a `checkout.session.completed` (paid) webhook to the app,
 * just like Stripe. `paymentIntentId` is stored on the payment (must be a real id
 * for the loser whose refund will hit Stripe; the winner is never refunded so a
 * placeholder is fine). `amountMinor`/`currency` must match the payment so the
 * app's amount-tamper guard approves it.
 */
export async function deliverCheckoutCompleted(
  request: APIRequestContext,
  args: { paymentId: string; paymentIntentId: string; amountMinor: number; currency: string }
): Promise<APIResponse> {
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const event = {
    id: `evt_e2e_${unique}`,
    object: "event",
    type: "checkout.session.completed",
    data: {
      object: {
        id: `cs_test_e2e_${unique}`,
        object: "checkout.session",
        payment_status: "paid",
        payment_intent: args.paymentIntentId,
        amount_total: args.amountMinor,
        currency: args.currency.toLowerCase(),
        metadata: { paymentId: args.paymentId },
      },
    },
  };

  const payload = JSON.stringify(event);
  const signature = stripe().webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET!,
  });

  // Send the exact signed bytes — the route verifies the signature against the
  // raw request body, so the body must equal `payload` verbatim.
  return request.post("/api/v1/webhooks/stripe", {
    headers: { "stripe-signature": signature, "content-type": "application/json" },
    data: payload,
  });
}

/**
 * Build, sign, and POST a `checkout.session.expired` webhook — the path Stripe
 * takes when the learner abandons checkout and the session times out. The app marks
 * the payment REJECTED and releases (soft-deletes) the PAYMENT_PENDING session that
 * was holding the slot. No charge ever succeeded, so nothing is refunded. The route
 * reads `metadata.paymentId`, so that's all the object needs.
 */
export async function deliverCheckoutExpired(
  request: APIRequestContext,
  args: { paymentId: string }
): Promise<APIResponse> {
  return deliverSignedEvent(request, {
    type: "checkout.session.expired",
    object: {
      id: `cs_test_e2e_${unique()}`,
      object: "checkout.session",
      payment_status: "unpaid",
      metadata: { paymentId: args.paymentId },
    },
  });
}

/**
 * Build, sign, and POST a `payment_intent.payment_failed` webhook — the path Stripe
 * takes when the learner's CARD IS DECLINED on the hosted checkout page. Like an
 * expiry, the app marks the payment REJECTED and releases the PAYMENT_PENDING session
 * (no charge succeeded, so nothing is refunded). The route reads
 * `paymentIntent.metadata.paymentId`.
 */
export async function deliverPaymentFailed(
  request: APIRequestContext,
  args: { paymentId: string; reason?: string }
): Promise<APIResponse> {
  return deliverSignedEvent(request, {
    type: "payment_intent.payment_failed",
    object: {
      id: `pi_test_e2e_${unique()}`,
      object: "payment_intent",
      status: "requires_payment_method",
      last_payment_error: { message: args.reason ?? "Your card was declined." },
      metadata: { paymentId: args.paymentId },
    },
  });
}

function unique(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

/** Sign and POST a minimal Stripe event with the exact raw bytes the route verifies. */
function deliverSignedEvent(
  request: APIRequestContext,
  args: { type: string; object: Record<string, unknown> }
): Promise<APIResponse> {
  const event = {
    id: `evt_e2e_${unique()}`,
    object: "event",
    type: args.type,
    data: { object: args.object },
  };
  const payload = JSON.stringify(event);
  const signature = stripe().webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET!,
  });
  return request.post("/api/v1/webhooks/stripe", {
    headers: { "stripe-signature": signature, "content-type": "application/json" },
    data: payload,
  });
}
