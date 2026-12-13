"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, XCircle } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { PaymentInstructions } from "@/components/payments/PaymentInstructions";
import { PaymentProofUpload } from "@/components/payments/PaymentProofUpload";
import { PaymentHistoryList } from "@/components/payments/PaymentHistoryList";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  usePayment,
  useCreatePayment,
  useCreateCheckoutSession,
  useGeoCountry,
  useCountryPrices,
} from "@/hooks/api/use-payments";

const isGatewayMode =
  process.env.NEXT_PUBLIC_PAYMENT_METHOD === "payment_gateway";

function PaymentsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const programmeName = searchParams.get("programme");
  const amountParam = searchParams.get("amount");
  const paymentReference = searchParams.get("ref");
  const paymentId = searchParams.get("paymentId");
  const programmeId = searchParams.get("programmeId");
  const cancelled = searchParams.get("cancelled");

  const amount = parseFloat(amountParam ?? "0");

  // Determine if we're in "payment flow" mode (navigated from programme) or "history" mode
  const isPaymentFlowMode = !!(programmeName || paymentId || programmeId);

  const { data: payment, isLoading: paymentLoading } = usePayment(paymentId);
  const createPayment = useCreatePayment();
  const createCheckout = useCreateCheckoutSession();
  const hasCreatedRef = useRef(false);
  const { data: detectedCountry } = useGeoCountry();
  const isLK = detectedCountry === "LK";
  const { data: countryPrices } = useCountryPrices(isLK && programmeId ? programmeId : null, isLK ? "LK" : undefined);
  const showLkrPrice = isLK && !!countryPrices?.length;

  // Manual payment flow: create payment record, then show upload UI
  const handleCreateManualPayment = useCallback(() => {
    if (!programmeId || !amountParam) return;
    createPayment.mutate(
      { programmeId, amount: parseFloat(amountParam), currency: showLkrPrice ? "LKR" : undefined },
      {
        onSuccess: (data) => {
          const params = new URLSearchParams(searchParams.toString());
          params.set("paymentId", data.id);
          router.replace(`/payments?${params.toString()}`);
        },
        onError: (error) => {
          toast.error(error.message);
          hasCreatedRef.current = false;
        },
      }
    );
  }, [programmeId, amountParam, createPayment, searchParams, router, showLkrPrice]);

  // Gateway payment flow: create Stripe checkout session, then redirect.
  // Amount & currency are derived server-side from the programme (PROGRAMME_FULL).
  const handleCreateCheckout = useCallback(() => {
    if (!programmeId || !amountParam || !programmeName) return;
    createCheckout.mutate(
      {
        programmeId,
        pricing: { kind: "PROGRAMME_FULL" },
      },
      {
        onSuccess: (data) => {
          // Redirect to Stripe Checkout
          window.location.href = data.checkoutUrl;
        },
        onError: (error) => {
          toast.error(error.message);
          hasCreatedRef.current = false;
        },
      }
    );
  }, [programmeId, amountParam, programmeName, createCheckout]);

  // Auto-create payment or checkout session when arriving from programme page
  useEffect(() => {
    if (!paymentId && programmeId && amountParam && !hasCreatedRef.current) {
      hasCreatedRef.current = true;
      if (isGatewayMode && programmeName) {
        handleCreateCheckout();
      } else {
        handleCreateManualPayment();
      }
    }
  }, [
    paymentId,
    programmeId,
    amountParam,
    programmeName,
    handleCreateManualPayment,
    handleCreateCheckout,
  ]);

  // History mode — show payment history list
  if (!isPaymentFlowMode) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12 flex flex-col gap-8">
        <PageHeader
          title="Your Payments"
          description="View your payment history and track statuses"
          breadcrumbs={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Payments" },
          ]}
        />
        <PaymentHistoryList />
      </div>
    );
  }

  // Payment flow mode
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12 flex flex-col gap-8">
      <PageHeader
        title="Payment"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Payments", href: "/payments" },
          { label: "Make Payment" },
        ]}
      />

      <Button
        variant="ghost"
        size="sm"
        className="w-fit"
        asChild
      >
        <Link href="/payments">
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Back to Payment History
        </Link>
      </Button>

      {/* Show cancelled alert for Stripe checkout cancellation */}
      {cancelled && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />
          <AlertDescription>
            Your payment was cancelled. You can try again or use the payment
            details below.
          </AlertDescription>
        </Alert>
      )}

      {/* Manual flow: show payment instructions if we have the details */}
      {!isGatewayMode && programmeName && amountParam && paymentReference && (
        <PaymentInstructions
          programmeName={programmeName}
          amount={amount}
          paymentReference={paymentReference}
          programmeId={programmeId}
        />
      )}

      {/* Manual flow: show proof upload if we have a payment */}
      {!isGatewayMode && paymentId && paymentLoading && <LoadingSpinner />}
      {!isGatewayMode && paymentId && payment && (
        <PaymentProofUpload
          paymentId={paymentId}
          currentStatus={payment.status}
          rejectionReason={payment.rejectionReason}
          currentProofUrl={payment.proofUrl}
          programmeName={programmeName}
        />
      )}

      {/* Gateway flow: show payment status for existing gateway payments */}
      {isGatewayMode && paymentId && payment && (
        <PaymentProofUpload
          paymentId={paymentId}
          currentStatus={payment.status}
          rejectionReason={payment.rejectionReason}
          currentProofUrl={null}
          programmeName={programmeName}
        />
      )}

      {/* Show creating/redirecting state */}
      {!paymentId &&
        (createPayment.isPending || createCheckout.isPending) && (
          <Card>
            <CardContent className="py-8 text-center">
              <LoadingSpinner />
              <p className="mt-4 text-muted-foreground">
                {isGatewayMode
                  ? "Redirecting to secure checkout..."
                  : "Setting up your payment..."}
              </p>
            </CardContent>
          </Card>
        )}

      {/* Show error state */}
      {!paymentId &&
        (createPayment.isError || createCheckout.isError) && (
          <Card>
            <CardContent className="py-8 text-center">
              <AlertCircle className="mx-auto mb-4 h-12 w-12 text-destructive" />
              <h3 className="text-lg font-semibold text-foreground">
                Payment Setup Failed
              </h3>
              <p className="mt-2 text-muted-foreground">
                {createPayment.error?.message ||
                  createCheckout.error?.message}
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => {
                  if (isGatewayMode) {
                    handleCreateCheckout();
                  } else {
                    handleCreateManualPayment();
                  }
                }}
              >
                Try Again
              </Button>
            </CardContent>
          </Card>
        )}
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <PaymentsContent />
    </Suspense>
  );
}
