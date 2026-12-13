"use client";

import { useRef, useState } from "react";
import {
  Upload,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileText,
  X,
  CalendarDays,
  Paperclip,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useUploadPaymentProof, usePaymentProofUrl } from "@/hooks/api/use-payments";
import {
  ALLOWED_PAYMENT_PROOF_TYPES,
  MAX_FILE_SIZE_BYTES,
} from "@/lib/constants/storage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface PaymentProofUploadProps {
  paymentId: string;
  currentStatus: "PENDING" | "SUBMITTED" | "APPROVED" | "REJECTED" | "REFUNDED";
  rejectionReason?: string | null;
  currentProofUrl?: string | null;
  programmeName?: string | null;
  onUploadSuccess?: () => void;
}

export function PaymentProofUpload({
  paymentId,
  currentStatus,
  rejectionReason,
  currentProofUrl,
  programmeName,
  onUploadSuccess,
}: PaymentProofUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const uploadMutation = useUploadPaymentProof(paymentId);
  const { data: proofSignedUrl } = usePaymentProofUrl(paymentId, !!currentProofUrl);

  const isUploading = uploadMutation.isPending;

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !ALLOWED_PAYMENT_PROOF_TYPES.includes(
        file.type as (typeof ALLOWED_PAYMENT_PROOF_TYPES)[number]
      )
    ) {
      toast.error("Invalid file type. Please use JPEG, PNG, or PDF.");
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error("File too large. Maximum size is 10MB.");
      return;
    }

    setSelectedFile(file);

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => setImagePreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setImagePreview(null);
    }

    // Reset input so the same file can be reselected after removal
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleRemove() {
    setSelectedFile(null);
    setImagePreview(null);
  }

  function handleUpload() {
    if (!selectedFile) return;

    uploadMutation.mutate(selectedFile, {
      onSuccess: () => {
        toast.success("Payment proof submitted successfully");
        setSelectedFile(null);
        setImagePreview(null);
        onUploadSuccess?.();
      },
      onError: (error) => {
        toast.error(error.message);
      },
    });
  }

  // ── APPROVED ──────────────────────────────────────────────────────────────

  if (currentStatus === "APPROVED") {
    return (
      <Card className="border-green-200 bg-green-50">
        <CardContent className="flex items-center gap-3 pt-6">
          <CheckCircle2 className="h-6 w-6 text-green-600" />
          <div>
            <p className="font-semibold text-green-800">Your payment has been approved!</p>
            <p className="text-sm text-green-700">
              Thank you for your payment. Your access has been activated.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // ── SUBMITTED ─────────────────────────────────────────────────────────────

  if (currentStatus === "SUBMITTED") {
    const scheduleParams = new URLSearchParams({ paymentId });
    if (programmeName) scheduleParams.set("programme", programmeName);

    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Payment Proof Submitted</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>
              Your payment proof has been submitted and is being reviewed. We&apos;ll notify you
              once it&apos;s been processed. This usually takes 1–2 business days.
            </AlertDescription>
          </Alert>

          <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
            <p className="text-sm font-medium text-foreground">Ready to choose your session time?</p>
            <p className="mt-1 text-sm text-muted-foreground">
              You can select a time slot now while we review your payment. Your session request will
              be processed once payment is verified.
            </p>
            <Button asChild className="mt-3" size="sm">
              <Link href={`/sessions/request?${scheduleParams.toString()}`}>
                <CalendarDays className="mr-2 h-4 w-4" />
                Schedule My Session
              </Link>
            </Button>
          </div>

          {proofSignedUrl && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium text-muted-foreground">Uploaded receipt:</p>
              <SubmittedProofPreview url={proofSignedUrl} />
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  // ── PENDING / REJECTED ────────────────────────────────────────────────────

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {currentStatus === "REJECTED" ? "Re-upload Payment Proof" : "Upload Your Bank Transfer Receipt"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentStatus === "REJECTED" && rejectionReason && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <p className="font-medium">Your previous proof was not accepted:</p>
              <p className="mt-1">{rejectionReason}</p>
              <p className="mt-2 text-sm">
                No worries — simply upload a new receipt below and we&apos;ll review it again.
              </p>
            </AlertDescription>
          </Alert>
        )}

        {currentStatus === "PENDING" && (
          <p className="text-sm text-muted-foreground">
            After making your bank transfer, upload a photo, screenshot, or PDF of your receipt
            below. We&apos;ll review it and confirm your payment within 1–2 business days.
          </p>
        )}

        {/* File preview */}
        {selectedFile && (
          <div className="rounded-lg border bg-muted/30 p-3">
            {imagePreview ? (
              <div className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagePreview}
                  alt="Receipt preview"
                  className="max-h-56 max-w-full rounded-md object-contain"
                />
                <button
                  type="button"
                  onClick={handleRemove}
                  className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-white shadow"
                  aria-label="Remove file"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10">
                    <FileText className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {(selectedFile.size / 1024).toFixed(0)} KB · PDF
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={handleRemove}
                  aria-label="Remove file"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            className="hidden"
            onChange={handleFileSelect}
            disabled={isUploading}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="gap-2"
          >
            <Paperclip className="h-4 w-4" />
            {selectedFile ? "Change File" : "Select File"}
          </Button>

          {selectedFile && (
            <Button
              type="button"
              onClick={handleUpload}
              disabled={isUploading}
              className="gap-2"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Upload Proof
                </>
              )}
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Accepted formats: JPEG, PNG, PDF · Maximum size: 10MB
        </p>
      </CardContent>
    </Card>
  );
}

// ─── Helper: preview already-submitted proof (image or PDF link) ──────────────

function SubmittedProofPreview({ url }: { url: string }) {
  const isPdf = url.includes(".pdf") || url.includes("application%2Fpdf");

  if (isPdf) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
      >
        <FileText className="h-4 w-4 text-primary" />
        View submitted PDF
      </a>
    );
  }

  return (
    <div className="relative h-48 w-48 overflow-hidden rounded-lg border">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Payment proof" className="h-full w-full object-cover" />
    </div>
  );
}
