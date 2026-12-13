import { NextRequest } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import {
  handleStripePaymentSuccess,
  handleStripePaymentFailure,
} from "@/services/payment.service";
import {
  syncExternalStripeRefund,
  markGatewayRefundFailed,
} from "@/services/refund.service";
import {
  confirmPaidSession,
  cancelPendingSessions,
} from "@/services/checkout-fulfillment.service";
import { createAdminNotifications } from "@/services/notification.service";
import { publishEvent } from "@/services/queue.service";

/**
 * Stripe webhook handler.
 * Verifies the webhook signature and processes payment events.
 *
 * Must use the raw request body for signature verification —
 * Next.js App Router gives us the raw body via request.text().
 */
export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[stripe-webhook] STRIPE_WEBHOOK_SECRET is not configured");
    return new Response("Webhook secret not configured", { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing stripe-signature header", { status: 400 });
  }

  let event: Stripe.Event;

  try {
    const body = await request.text();
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[stripe-webhook] Signature verification failed: ${message}`);
    return new Response(`Webhook signature verification failed`, {
      status: 400,
    });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const paymentId = session.metadata?.paymentId;

        if (!paymentId) {
          console.warn(
            "[stripe-webhook] checkout.session.completed missing paymentId metadata"
          );
          break;
        }

        if (session.payment_status === "paid") {
          const payment = await handleStripePaymentSuccess({
            paymentId,
            stripePaymentIntentId:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent?.id ?? "",
            stripeSessionId: session.id,
            amountTotal: session.amount_total,
            currency: session.currency,
          });

          // null = amount/currency mismatch — payment left unapproved, flag for admins
          if (!payment) {
            createAdminNotifications(
              "NEW_PAYMENT_PROOF",
              "Stripe Payment Needs Review",
              `Stripe checkout session ${session.id} was paid but its amount/currency did not match payment ${paymentId}. The payment was NOT auto-approved — please review it in the Stripe Dashboard.`,
              { paymentId, stripeSessionId: session.id }
            ).catch((err) =>
              console.error(
                "[stripe-webhook] Failed to create mismatch notification:",
                err
              )
            );
            break;
          }

          // Transition the PAYMENT_PENDING session(s) created at checkout into the
          // normal post-payment lifecycle (and create the programme enrollment). The
          // session already exists and holds its slot — this only advances its status.
          // Idempotent, so a Stripe retry is safe. Runs before the approval email.
          await confirmPaidSession(payment.id);

          // Trigger the same email flow as manual approval
          publishEvent("payment.approved", {
            paymentId: payment.id,
          }).catch((err) =>
            console.error(
              "[stripe-webhook] Failed to publish payment.approved event:",
              err
            )
          );
        }
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        const paymentId = session.metadata?.paymentId;

        if (paymentId) {
          await handleStripePaymentFailure({
            paymentId,
            reason: "Stripe checkout session expired",
          });
          // Free the slot: soft-delete the PAYMENT_PENDING session(s) for this payment.
          await cancelPendingSessions(paymentId);
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const paymentId = paymentIntent.metadata?.paymentId;

        if (paymentId) {
          const failureMessage =
            paymentIntent.last_payment_error?.message ?? "Payment failed";

          await handleStripePaymentFailure({
            paymentId,
            reason: failureMessage,
          });
          // Free the slot: soft-delete the PAYMENT_PENDING session(s) for this payment.
          await cancelPendingSessions(paymentId);

          publishEvent("payment.rejected", {
            paymentId,
          }).catch((err) =>
            console.error(
              "[stripe-webhook] Failed to publish payment.rejected event:",
              err
            )
          );
        }
        break;
      }

      case "charge.refunded": {
        // Keeps the DB in sync when a refund is issued from the Stripe
        // Dashboard. App-initiated refunds are matched by gatewayRefundId
        // and skipped (idempotent).
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : charge.payment_intent?.id;

        if (paymentIntentId) {
          const stripe = getStripe();
          const refunds = await stripe.refunds.list({
            charge: charge.id,
            limit: 10,
          });
          for (const stripeRefund of refunds.data) {
            if (stripeRefund.status !== "succeeded" && stripeRefund.status !== "pending") {
              continue;
            }
            await syncExternalStripeRefund({
              paymentIntentId,
              stripeRefundId: stripeRefund.id,
              amountMinor: stripeRefund.amount,
              currency: stripeRefund.currency,
            });
          }
        }
        break;
      }

      case "refund.failed": {
        // A previously-accepted refund failed asynchronously (e.g. the bank
        // rejected it). Mark the refund FAILED and restore the payment to
        // APPROVED so it can be refunded again.
        const stripeRefund = event.data.object as Stripe.Refund;
        const refund = await markGatewayRefundFailed(stripeRefund.id);

        if (refund) {
          createAdminNotifications(
            "NEW_PAYMENT_PROOF",
            "Stripe Refund Failed",
            `Stripe reported that refund ${stripeRefund.id} failed after being accepted. The refund has been marked as failed and the payment restored to approved — please re-issue it.`,
            { refundId: refund.id, paymentId: refund.paymentId }
          ).catch((err) =>
            console.error(
              "[stripe-webhook] Failed to create refund-failed notification:",
              err
            )
          );
        }
        break;
      }

      default:
        // Unhandled event type — acknowledged but not processed
        break;
    }
  } catch (error) {
    console.error(
      `[stripe-webhook] Error handling ${event.type}:`,
      error
    );
    return new Response("Webhook handler failed", { status: 500 });
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
