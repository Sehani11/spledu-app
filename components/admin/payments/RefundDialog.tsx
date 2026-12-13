"use client";

import { useState, useRef, useEffect } from "react";
import { Loader2, Upload, AlertTriangle, CheckCircle2, XCircle, X, FileText } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateRefund, type RefundData } from "@/hooks/api/use-refunds";
import type { PaymentData } from "@/hooks/api/use-payments";
import { formatCurrency } from "@/lib/utils/currency";

interface RefundDialogProps {
  payment: PaymentData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = "form" | "confirm" | "done";

function getRefundMethod(payment: PaymentData): "MANUAL" | "PAYMENT_GATEWAY" {
  if (payment.method === "PAYMENT_GATEWAY") return "PAYMENT_GATEWAY";
  if (process.env.NEXT_PUBLIC_PAYMENT_METHOD === "payment_gateway") return "PAYMENT_GATEWAY";
  return "MANUAL";
}

export function RefundDialog({ payment, open, onOpenChange }: RefundDialogProps) {
  const [step, setStep] = useState<Step>("form");
  const [reason, setReason] = useState("");
  const [cancelSessions, setCancelSessions] = useState(false);
  const [refundAmount, setRefundAmount] = useState<string>("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [refundResult, setRefundResult] = useState<RefundData | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!proofFile) {
      setPreviewUrl(null);
      return;
    }
    if (proofFile.type.startsWith("image/")) {
      const url = URL.createObjectURL(proofFile);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [proofFile]);

  const createRefund = useCreateRefund();

  const isProcessing = createRefund.isPending;
  const method = payment ? getRefundMethod(payment) : "MANUAL";
  const isManual = method === "MANUAL";

  function reset() {
    setStep("form");
    setReason("");
    setCancelSessions(false);
    setRefundAmount("");
    setProofFile(null);
    setPreviewUrl(null);
    setRefundResult(null);
  }

  function handleOpenChange(newOpen: boolean) {
    if (!newOpen) reset();
    onOpenChange(newOpen);
  }

  async function handleSubmit() {
    if (!payment) return;

    const amount = parseFloat(refundAmount);

    try {
      const result = await createRefund.mutateAsync({
        paymentId: payment.id,
        amount,
        reason: reason.trim(),
        method,
        cancelSessions,
        file: isManual && proofFile ? proofFile : undefined,
      });

      setRefundResult(result.refund);
      setStep("done");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to process refund");
    }
  }

  if (!payment) return null;

  const parsedAmount = parseFloat(refundAmount);
  const amountValid =
    !isNaN(parsedAmount) && parsedAmount > 0 && parsedAmount <= payment.amount;
  const formValid =
    reason.trim().length >= 10 &&
    amountValid &&
    (!isManual || !!proofFile); // proof required for manual

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Process Refund</DialogTitle>
          <DialogDescription>
            Refund for {payment.user?.fullName} &mdash;{" "}
            {formatCurrency(payment.amount, payment.currency)} &middot;{" "}
            <span className="font-medium">
              {isManual
                ? "Manual (bank transfer)"
                : `Gateway (${payment.gatewayProvider ?? "online"})`}
            </span>
          </DialogDescription>
        </DialogHeader>

        {step === "form" && (
          <div className="space-y-5">
            {/* Amount */}
            <div className="space-y-1.5">
              <Label htmlFor="refundAmount">Refund Amount ({payment.currency})</Label>
              <input
                id="refundAmount"
                type="number"
                step="0.01"
                min="0.01"
                max={payment.amount}
                placeholder={payment.amount.toFixed(2)}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              <p className="text-xs text-muted-foreground">
                Original payment: {formatCurrency(payment.amount, payment.currency)}
              </p>
            </div>

            {/* Reason */}
            <div className="space-y-1.5">
              <Label htmlFor="reason">Reason for Refund</Label>
              <Textarea
                id="reason"
                placeholder="Explain why this refund is being issued (minimum 10 characters)..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
              />
            </div>

            {/* Proof upload — required for manual refunds */}
            {isManual && (
              <div className="space-y-2">
                <Label>
                  Proof of Bank Transfer{" "}
                  <span className="text-destructive">*</span>
                </Label>
                {proofFile ? (
                  <div className="rounded-lg border border-green-200 bg-green-50 overflow-hidden">
                    {previewUrl && (
                      <div className="relative bg-white border-b border-green-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewUrl}
                          alt="Proof preview"
                          className="w-full max-h-48 object-contain"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-3 px-3 py-2.5">
                      {!previewUrl && <FileText className="h-6 w-6 shrink-0 text-green-600" />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-green-800 truncate">{proofFile.name}</p>
                        <p className="text-xs text-green-600">{(proofFile.size / 1024).toFixed(0)} KB</p>
                      </div>
                      <button
                        onClick={() => setProofFile(null)}
                        className="rounded p-1 text-green-600 hover:bg-green-100"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-muted-foreground/25 p-6 text-center transition hover:border-muted-foreground/50"
                  >
                    <Upload className="h-5 w-5 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      Click to select receipt (JPEG, PNG, or PDF, max 10 MB)
                    </p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  className="hidden"
                  onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                />
                <p className="text-xs text-muted-foreground">
                  Proof of the bank transfer must be uploaded to complete the refund.
                </p>
              </div>
            )}

            {/* Cancel Sessions */}
            <div className="rounded-lg border bg-muted/40 p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="cancelSessions"
                  checked={cancelSessions}
                  onCheckedChange={(checked) => setCancelSessions(!!checked)}
                  className="mt-0.5"
                />
                <div>
                  <label
                    htmlFor="cancelSessions"
                    className="cursor-pointer text-sm font-medium leading-none"
                  >
                    Cancel all booked sessions immediately
                  </label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    All pending, approved, and tutor-review sessions linked to this payment will be
                    cancelled. Leave unchecked to cancel sessions manually later.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <Button onClick={() => setStep("confirm")} disabled={!formValid}>
                Continue
              </Button>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {step === "confirm" && (
          <div className="space-y-5">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <div className="flex gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="text-sm text-amber-800">
                  <p className="font-medium">Confirm refund details</p>
                  <ul className="mt-2 space-y-1">
                    <li>
                      Amount:{" "}
                      <strong>
                        {formatCurrency(parseFloat(refundAmount), payment.currency)}
                      </strong>
                    </li>
                    <li>
                      Method:{" "}
                      <strong>
                        {isManual ? "Manual bank transfer" : "Payment gateway"}
                      </strong>
                    </li>
                    <li>
                      Sessions:{" "}
                      <strong>
                        {cancelSessions
                          ? "Will be cancelled immediately"
                          : "Not cancelled (manage separately)"}
                      </strong>
                    </li>
                    {isManual && proofFile && (
                      <li>
                        Proof: <strong>{proofFile.name}</strong>
                      </li>
                    )}
                    <li>
                      Reason: <strong>{reason}</strong>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={handleSubmit} disabled={isProcessing}>
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing…
                  </>
                ) : (
                  "Confirm Refund"
                )}
              </Button>
              <Button variant="outline" onClick={() => setStep("form")} disabled={isProcessing}>
                Back
              </Button>
            </div>
          </div>
        )}

        {step === "done" && (
          <div className="space-y-5">
            {refundResult?.status === "COMPLETED" ? (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <CheckCircle2 className="h-12 w-12 text-green-500" />
                <div>
                  <p className="text-base font-semibold">Refund Completed</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatCurrency(refundResult.amount, payment.currency)} refund processed
                    successfully. The learner has been notified.
                  </p>
                </div>
                {refundResult.gatewayRefundId && (
                  <p className="text-xs text-muted-foreground">
                    Gateway refund ID: {refundResult.gatewayRefundId}
                  </p>
                )}
              </div>
            ) : refundResult?.status === "FAILED" ? (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <XCircle className="h-12 w-12 text-red-500" />
                <div>
                  <p className="text-base font-semibold">Gateway Refund Failed</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    The payment gateway could not process the refund automatically. Please issue the
                    refund manually via your payment gateway dashboard.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <CheckCircle2 className="h-12 w-12 text-amber-500" />
                <div>
                  <p className="text-base font-semibold">Refund Initiated</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Refund is pending. The learner has been notified.
                  </p>
                </div>
                <Badge className="bg-amber-100 text-amber-800 border-amber-200">PENDING</Badge>
              </div>
            )}

            <Button className="w-full" onClick={() => handleOpenChange(false)}>
              Close
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
