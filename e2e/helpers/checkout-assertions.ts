import { expect, type Page } from "@playwright/test";

// Generic checkout / payment-return assertions shared by EVERY paid E2E flow (region
// pricing, programme & consultation approve-reject, slot-taken refund). They cover the two
// legs the Stripe webhook bridge would otherwise skip: that a real Stripe Checkout Session
// was minted, and that the learner's post-payment return page reaches the completed state.

/**
 * Assert a PAID checkout response returned a real Stripe-hosted Checkout URL. This proves a
 * Stripe Checkout Session was actually created (the real production object), rather than a
 * free £0 short-circuit (which returns an in-app /payments/success URL). `body` is included
 * in the failure message so a non-Stripe / error response is diagnosable.
 */
export function assertCheckoutIsStripe(checkoutUrl: string | undefined, body?: unknown): void {
  expect(
    checkoutUrl,
    `paid checkout should return a Stripe-hosted URL: ${JSON.stringify(body)}`
  ).toBeTruthy();
  expect(checkoutUrl).toMatch(/checkout\.stripe\.com/);
}

/**
 * Visit the payment-success page the learner lands on when returning from Stripe and assert
 * it shows the completed state. Covers the real return-from-gateway leg the webhook bridge
 * otherwise skips: the page polls /api/v1/payments/{id} and, once the webhook has approved
 * it, renders "Payment Complete".
 */
export async function assertPaymentSuccessPage(page: Page, paymentId: string): Promise<void> {
  await page.goto(`/payments/success?paymentId=${paymentId}`);
  await expect(page.getByText("Payment Complete")).toBeVisible({ timeout: 20_000 });
}
