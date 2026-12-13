"use client";

import Link from "next/link";
import { AlertCircle, CalendarDays, CheckCircle2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useRequireAuth } from "@/providers/AuthProvider";
import { useUserPayments } from "@/hooks/api/use-payments";
import { useMyLiveSessionEnrollment } from "@/hooks/api/use-enrollments";

const isGatewayMode =
  process.env.NEXT_PUBLIC_PAYMENT_METHOD === "payment_gateway";

interface ProgrammeSessionBookingProps {
  programmeId: string;
  programmeName: string;
  price: number;
}

export function ProgrammeSessionBooking({
  programmeId,
  programmeName,
  price,
}: ProgrammeSessionBookingProps) {
  const { status, isAuthorized } = useRequireAuth(["learner"]);
  const { data: paymentsData, isLoading: loadingPayments } = useUserPayments(undefined, 1, 100);
  const payments = paymentsData?.items ?? [];
  const { data: enrollment, isLoading: loadingEnrollment } = useMyLiveSessionEnrollment(
    status === "authenticated" && isAuthorized ? programmeId : null
  );

  if (status === "loading") return null;

  // Signed in but not a learner (admin / tutor) — hide booking entirely
  if (status === "authenticated" && !isAuthorized) return null;

  // Not signed in
  if (status === "unauthenticated") {
    return (
      <div>
        <div className="flex items-center gap-2 text-lg font-semibold">
          <CalendarDays className="h-5 w-5 text-primary" />
          Book a Session
        </div>
        <div className="mt-3 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">
            Sign in as a learner to book a session for this course.
          </p>
          <Button asChild className="w-full">
            <Link href={`/login?redirect=/programmes/${encodeURIComponent(programmeName)}`}>
              Sign in to Book
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  if (loadingPayments || loadingEnrollment) {
    return (
      <div className="flex justify-center py-4">
        <LoadingSpinner />
      </div>
    );
  }

  // All hours exhausted — no further booking allowed
  if (enrollment && enrollment.hoursRemaining <= 0) {
    return (
      <div>
        <div className="flex items-center gap-2 text-lg font-semibold">
          <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
          Course Sessions Completed
        </div>
        <div className="mt-3">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You have completed all <span className="font-semibold">{enrollment.totalHours}h</span> for{" "}
              <span className="font-semibold">{programmeName}</span>. No further sessions can be booked.
              Please contact us if you need to extend your course.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  const sessionParams = new URLSearchParams({
    programmeId,
    programme: programmeName,
    amount: price.toString(),
  });

  const paymentParams = new URLSearchParams({
    programmeId,
    programme: programmeName,
    amount: price.toString(),
    ref: `SPL-${programmeId.slice(0, 8).toUpperCase()}`,
  });

  const existingPayment = payments.find((p) => p.programmeId === programmeId);

  // Refunded — booking is permanently blocked for this course
  if (existingPayment?.status === "REFUNDED") {
    return (
      <div>
        <div className="flex items-center gap-2 text-lg font-semibold">
          <CalendarDays className="h-5 w-5 text-muted-foreground" />
          Book a Session for This Course
        </div>
        <div className="mt-3">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Your payment for <span className="font-semibold">{programmeName}</span> has been
              refunded. Session booking is no longer available for this course. Please contact
              us if you have any questions.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  // Payment was rejected — prompt re-upload (manual) or retry (gateway)
  if (existingPayment?.status === "REJECTED" && !isGatewayMode) {
    return (
      <div>
        <div className="flex items-center gap-2 text-lg font-semibold">
          <CalendarDays className="h-5 w-5 text-primary" />
          Book a Session for This Course
        </div>
        <div className="mt-3 space-y-3">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Your previous payment proof was rejected. Please re-upload a valid
              receipt to continue.
              {existingPayment.rejectionReason && (
                <span className="mt-1 block text-xs">
                  {existingPayment.rejectionReason}
                </span>
              )}
            </AlertDescription>
          </Alert>
          <Button asChild>
            <Link href={`/payments?${paymentParams.toString()}`}>
              <Upload className="mr-2 h-4 w-4" />
              Re-upload Payment Proof
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  // Already enrolled with remaining hours — skip payment, go straight to slot booking
  if (enrollment && enrollment.hoursRemaining > 0) {
    return (
      <div>
        <div className="flex items-center gap-2 text-lg font-semibold">
          <CalendarDays className="h-5 w-5 text-primary" />
          Book Remaining Sessions
        </div>
        <div className="mt-3 space-y-3">
          <p className="text-sm text-muted-foreground">
            You have{" "}
            <span className="font-medium text-foreground">{enrollment.hoursRemaining}h</span> remaining
            for <span className="font-medium text-foreground">{programmeName}</span>. Book your next session below.
          </p>
          <Button asChild className="w-full">
            <Link href={`/sessions/request?programmeId=${programmeId}`}>
              <CalendarDays className="mr-2 h-4 w-4" />
              Book Remaining Sessions
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  // Ready to book (no payment yet, pending, or submitted/approved)
  return (
    <div>
      <div className="flex items-center gap-2 text-lg font-semibold">
        <CalendarDays className="h-5 w-5 text-primary" />
        Book a Session for This Course
      </div>
      <div className="mt-3 space-y-3">
        <p className="text-sm text-muted-foreground">
          Select an available time slot and request a live session linked to{" "}
          <span className="font-medium text-foreground">{programmeName}</span>.
          {isGatewayMode
            ? " You'll be directed to secure online payment during the booking process."
            : " Payment proof is required to complete your booking."}
        </p>
        <Button asChild className="w-full">
          <Link href={`/sessions/request?${sessionParams.toString()}`}>
            <CalendarDays className="mr-2 h-4 w-4" />
            Book a Session
          </Link>
        </Button>
      </div>
    </div>
  );
}
