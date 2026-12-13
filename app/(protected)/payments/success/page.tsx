"use client";

import { Suspense, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  CalendarDays,
  ArrowLeft,
  Loader2,
} from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { type PaymentData } from "@/hooks/api/use-payments";

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const paymentId = searchParams.get("paymentId");

  // The Stripe redirect can land before the webhook does — poll the payment
  // until it reaches a terminal status instead of assuming success. The webhook
  // is the single writer: it approves the payment AND creates the booking in the
  // same request, so by the time we see APPROVED the booking already exists.
  const [polling, setPolling] = useState(true);
  const { data: payment, isLoading } = useQuery({
    queryKey: ["payments", paymentId, "confirmation"],
    queryFn: async () => {
      const res = await fetch(`/api/v1/payments/${paymentId}`);
      if (!res.ok) throw new Error("Failed to fetch payment");
      const json = await res.json();
      return json.data as PaymentData;
    },
    enabled: !!paymentId,
    refetchInterval: polling ? 3000 : false,
  });

  useEffect(() => {
    if (
      payment &&
      payment.status !== "PENDING" &&
      payment.status !== "SUBMITTED"
    ) {
      setPolling(false);
    }
  }, [payment]);

  if (isLoading) return <LoadingSpinner />;

  const programmeName = payment?.programme?.title ?? "your programme";
  const status = payment?.status;
  const stillProcessing =
    !!paymentId && (status === "PENDING" || status === "SUBMITTED");
  const failed = status === "REJECTED";
  const approved = status === "APPROVED";
  // A booking was attached to this payment and created by the webhook.
  const hasBooking = !!payment?.hasSession;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 lg:px-8 lg:py-12 flex flex-col gap-8">
      <PageHeader
        title={
          failed
            ? "Payment Failed"
            : stillProcessing
              ? "Confirming Payment"
              : "Payment Successful"
        }
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Payments", href: "/payments" },
          {
            label: failed
              ? "Payment Failed"
              : stillProcessing
                ? "Confirming Payment"
                : "Payment Successful",
          },
        ]}
      />

      {stillProcessing && (
        <Card>
          <CardContent className="py-8 text-center space-y-4">
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
            <div>
              <h2 className="text-xl font-semibold">Confirming your payment…</h2>
              <p className="mt-2 text-muted-foreground">
                We&apos;re waiting for Stripe to confirm your payment. This
                usually takes a few seconds — please don&apos;t close this page.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {failed && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="py-8 text-center space-y-4">
            <AlertCircle className="mx-auto h-16 w-16 text-destructive" />
            <div>
              <h2 className="text-xl font-semibold text-destructive">
                Payment Not Completed
              </h2>
              <p className="mt-2 text-muted-foreground">
                {payment?.rejectionReason ||
                  "Your payment was not completed. No money has been taken."}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Button asChild>
                <Link href="/sessions/request">Try Again</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/payments">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  View Payment History
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {approved && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="py-8 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-16 w-16 text-green-600" />
            <div>
              <h2 className="text-xl font-semibold text-green-800">
                Payment Complete
              </h2>
              <p className="mt-2 text-green-700">
                Your payment for {programmeName} has been processed successfully.
              </p>
              {hasBooking && (
                <p className="mt-2 text-green-700">
                  Your session has been booked and sent for tutor review.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              {hasBooking ? (
                <Button asChild>
                  <Link href="/my-sessions">
                    <CalendarDays className="mr-2 h-4 w-4" />
                    View My Sessions
                  </Link>
                </Button>
              ) : (
                paymentId && (
                  <Button asChild>
                    <Link
                      href={`/sessions/request?paymentId=${paymentId}${payment?.programmeId ? `&programmeId=${payment.programmeId}` : ""}${payment?.programme ? `&programme=${encodeURIComponent(payment.programme.title)}` : ""}`}
                    >
                      <CalendarDays className="mr-2 h-4 w-4" />
                      Schedule My Session
                    </Link>
                  </Button>
                )
              )}
              <Button variant="outline" asChild>
                <Link href="/payments">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  View Payment History
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* No paymentId, or an unexpected status (e.g. REFUNDED) */}
      {!stillProcessing && !failed && !approved && (
        <Card>
          <CardContent className="py-8 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-16 w-16 text-muted-foreground" />
            <p className="text-muted-foreground">
              You can review your payments below.
            </p>
            <Button variant="outline" asChild>
              <Link href="/payments">
                <ArrowLeft className="mr-2 h-4 w-4" />
                View Payment History
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <PaymentSuccessContent />
    </Suspense>
  );
}
