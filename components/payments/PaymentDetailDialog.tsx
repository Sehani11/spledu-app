"use client";

import { useRouter } from "next/navigation";
import { ImageOff, Upload, Loader2, Globe } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePayment, usePaymentProofUrl } from "@/hooks/api/use-payments";
import { getStatusLabel, getStatusColor } from "./payment-status-utils";
import { formatCurrency } from "@/lib/utils/currency";

interface PaymentDetailDialogProps {
  paymentId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PaymentDetailDialog({
  paymentId,
  open,
  onOpenChange,
}: PaymentDetailDialogProps) {
  const router = useRouter();
  const { data: payment, isLoading } = usePayment(paymentId);
  const { data: signedProofUrl, isLoading: isProofLoading } = usePaymentProofUrl(
    paymentId,
    !!payment?.proofUrl
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Payment Details</DialogTitle>
        </DialogHeader>

        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        )}

        {payment && (
          <div className="space-y-5">
            {/* Payment info grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">Course</p>
                <p className="font-medium">
                  {payment.programme?.title || "Course"}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Amount</p>
                <p className="text-lg font-semibold">
                  {formatCurrency(payment.amount, payment.currency)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge className={getStatusColor(payment.status)}>
                  {getStatusLabel(payment.status)}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Payment Method</p>
                <div className="flex items-center gap-1.5 font-medium">
                  {payment.method === "PAYMENT_GATEWAY" ? (
                    <>
                      <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                      Online{payment.gatewayProvider ? ` (${payment.gatewayProvider})` : ""}
                    </>
                  ) : (
                    "Bank Transfer"
                  )}
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Submitted</p>
                <p className="font-medium">
                  {new Date(payment.createdAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Last Updated</p>
                <p className="font-medium">
                  {new Date(payment.updatedAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>

            {/* Proof image — only for manual payments */}
            {payment.method !== "PAYMENT_GATEWAY" && (
              <div>
                <p className="mb-2 text-sm font-medium text-muted-foreground">
                  Payment Proof
                </p>
                {payment.proofUrl ? (
                  <div className="overflow-hidden rounded-lg border">
                    {isProofLoading ? (
                      <div className="flex items-center justify-center bg-gray-50 p-8">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                      </div>
                    ) : signedProofUrl ? (
                      <img
                        src={signedProofUrl}
                        alt="Payment receipt"
                        className="max-h-72 w-full object-contain bg-gray-50"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center bg-gray-50 p-8">
                        <ImageOff className="h-8 w-8 text-muted-foreground" />
                        <p className="mt-2 text-sm text-muted-foreground">
                          Failed to load proof image
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-lg border border-dashed bg-muted/50 p-6">
                    <ImageOff className="h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                      No receipt uploaded yet
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Status-specific messaging */}
            {payment.status === "SUBMITTED" && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm text-amber-800">
                  We&apos;ve received your payment proof and will review it
                  shortly. You&apos;ll be notified once it&apos;s processed.
                </p>
              </div>
            )}

            {payment.status === "APPROVED" && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                <p className="text-sm text-green-800">
                  Your payment has been approved. You&apos;re all set!
                </p>
              </div>
            )}

            {payment.status === "REJECTED" && payment.rejectionReason && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-medium text-red-800">
                  Here&apos;s what happened
                </p>
                <p className="mt-1 text-sm text-red-700">
                  {payment.rejectionReason}
                </p>
                <p className="mt-2 text-sm text-red-600">
                  No worries — you can re-upload a clearer receipt below.
                </p>
              </div>
            )}

            {/* Action buttons — only for manual payments */}
            {payment.method !== "PAYMENT_GATEWAY" &&
              (payment.status === "PENDING" ||
                payment.status === "REJECTED") && (
                <Button
                  className="w-full"
                  variant={
                    payment.status === "REJECTED" ? "destructive" : "default"
                  }
                  onClick={() => {
                    onOpenChange(false);
                    router.push(`/payments?paymentId=${payment.id}`);
                  }}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {payment.status === "REJECTED"
                    ? "Re-upload Proof"
                    : "Upload Proof"}
                </Button>
              )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
