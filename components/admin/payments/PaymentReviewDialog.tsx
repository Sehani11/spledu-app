"use client";

import { useState } from "react";
import { Check, X, Loader2, ImageOff, Globe, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  useApprovePayment,
  useRejectPayment,
  usePaymentProofUrl,
  type PaymentData,
} from "@/hooks/api/use-payments";
import { getStatusColor, getPaymentSubjectLabel } from "./payment-utils";
import { RefundDialog } from "./RefundDialog";
import { formatCurrency } from "@/lib/utils/currency";

interface PaymentReviewDialogProps {
  payment: PaymentData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PaymentReviewDialog({
  payment,
  open,
  onOpenChange,
}: PaymentReviewDialogProps) {
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const approveMutation = useApprovePayment();
  const rejectMutation = useRejectPayment();
  const { data: signedProofUrl, isLoading: isProofLoading } = usePaymentProofUrl(
    payment?.id ?? null,
    !!payment?.proofUrl
  );

  if (!payment) return null;

  const isSubmitted = payment.status === "SUBMITTED";
  const isProcessing = approveMutation.isPending || rejectMutation.isPending;

  async function handleApprove() {
    try {
      await approveMutation.mutateAsync(payment!.id);
      toast.success("Payment approved successfully");
      onOpenChange(false);
      resetState();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to approve payment"
      );
    }
  }

  async function handleReject() {
    if (rejectionReason.trim().length < 10) {
      toast.error("Please provide a detailed reason (at least 10 characters)");
      return;
    }

    try {
      await rejectMutation.mutateAsync({
        paymentId: payment!.id,
        rejectionReason: rejectionReason.trim(),
      });
      toast.success("Payment rejected");
      onOpenChange(false);
      resetState();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reject payment"
      );
    }
  }

  function resetState() {
    setShowRejectForm(false);
    setShowApproveConfirm(false);
    setRejectionReason("");
    setRefundDialogOpen(false);
  }

  function handleOpenChange(newOpen: boolean) {
    if (!newOpen) resetState();
    onOpenChange(newOpen);
  }

  return (
    <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Review Payment</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Payment Details */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-sm text-muted-foreground">Learner</p>
              <p className="font-medium">
                {payment.user?.fullName || "Unknown"}
              </p>
              <p className="text-sm text-muted-foreground">
                {payment.user?.email}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Programme</p>
              <p className="font-medium">
                {getPaymentSubjectLabel(payment)}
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
              {(() => {
                const isPartialRefund =
                  payment.status === "REFUNDED" &&
                  payment.refundedAmount != null &&
                  payment.refundedAmount < payment.amount;
                return (
                  <div className="space-y-1">
                    <Badge className={getStatusColor(payment.status)}>
                      {isPartialRefund ? "Partially Refunded" : payment.status}
                    </Badge>
                    {payment.status === "REFUNDED" &&
                      payment.refundedAmount != null && (
                        <p className="text-xs text-muted-foreground">
                          {isPartialRefund
                            ? `${formatCurrency(payment.refundedAmount, payment.currency)} of ${formatCurrency(payment.amount, payment.currency)} refunded`
                            : `${formatCurrency(payment.refundedAmount, payment.currency)} refunded`}
                        </p>
                      )}
                  </div>
                );
              })()}
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Payment Method</p>
              <div className="flex items-center gap-1.5 font-medium">
                {payment.amount <= 0 ? (
                  "Free"
                ) : payment.method === "PAYMENT_GATEWAY" ? (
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
          </div>

          {/* Receipt Image — only for manual payments */}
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
                      className="max-h-96 w-full object-contain bg-gray-50"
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
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed bg-muted/50 p-8">
                  <ImageOff className="h-8 w-8 text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    No receipt uploaded
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Gateway payment info */}
          {payment.method === "PAYMENT_GATEWAY" && payment.status === "APPROVED" && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4">
              <p className="text-sm text-green-800">
                This payment was automatically approved via the payment gateway.
                {payment.paidAt && (
                  <> Paid on {new Date(payment.paidAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}.</>
                )}
              </p>
            </div>
          )}

          {/* Rejection Reason (if already rejected) */}
          {payment.status === "REJECTED" && payment.rejectionReason && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-medium text-red-800">
                Rejection Reason
              </p>
              <p className="mt-1 text-sm text-red-700">
                {payment.rejectionReason}
              </p>
            </div>
          )}

          {/* Refund button — only for APPROVED payments */}
          {payment.status === "APPROVED" && (
            <div>
              <Button
                variant="outline"
                onClick={() => {
                  setRefundDialogOpen(true);
                  onOpenChange(false); // close review dialog, refund dialog takes over
                }}
                className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Process Refund
              </Button>
            </div>
          )}

          {/* Action Buttons (only for SUBMITTED manual payments — gateway payments are auto-approved) */}
          {isSubmitted && payment.method !== "PAYMENT_GATEWAY" && (
            <div className="space-y-4">
              {showRejectForm ? (
                <div className="space-y-3">
                  <Label htmlFor="rejectionReason">Rejection Reason</Label>
                  <Textarea
                    id="rejectionReason"
                    placeholder="Please explain why this payment proof is being rejected (minimum 10 characters)..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    rows={3}
                    disabled={isProcessing}
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      onClick={handleReject}
                      disabled={
                        isProcessing || rejectionReason.trim().length < 10
                      }
                    >
                      {rejectMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Rejecting...
                        </>
                      ) : (
                        "Confirm Rejection"
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowRejectForm(false);
                        setRejectionReason("");
                      }}
                      disabled={isProcessing}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : showApproveConfirm ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Are you sure you want to approve this payment? The learner
                    will be notified and granted access.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleApprove}
                      disabled={isProcessing}
                      className="bg-success hover:bg-success-hover"
                    >
                      {approveMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Approving...
                        </>
                      ) : (
                        "Confirm Approval"
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setShowApproveConfirm(false)}
                      disabled={isProcessing}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button
                    onClick={() => setShowApproveConfirm(true)}
                    disabled={isProcessing}
                    className="bg-success text-success-foreground hover:bg-success-hover"
                  >
                    <Check className="mr-2 h-4 w-4" />
                    Approve Payment
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setShowRejectForm(true)}
                    disabled={isProcessing}
                  >
                    <X className="mr-2 h-4 w-4" />
                    Reject Payment
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>

    <RefundDialog
      payment={payment}
      open={refundDialogOpen}
      onOpenChange={setRefundDialogOpen}
    />
    </>
  );
}
