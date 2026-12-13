"use client";

import { useState } from "react";
import { Check, X, Loader2, Video, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { SessionData } from "@/hooks/api/use-sessions";
import {
  useTutorApproveSession,
  useTutorRejectSession,
  useTutorCompleteSession,
  useTutorCancelSession,
} from "@/hooks/api/use-tutor-sessions";
import { useGenerateGoogleMeet } from "@/hooks/api/use-sessions";
import { getSessionStatusColor, formatSessionType, getPendingStatusLabel } from "@/components/admin/sessions/session-utils";
import {
  formatSessionDateLong,
  formatSessionTime,
  getSystemTimezone,
  getTimezoneAbbr,
} from "@/lib/utils/tz";

const systemTz = getSystemTimezone();

interface TutorSessionReviewDialogProps {
  session: SessionData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ActiveForm = null | "approve" | "reject" | "cancel";

export function TutorSessionReviewDialog({
  session,
  open,
  onOpenChange,
}: TutorSessionReviewDialogProps) {
  const [activeForm, setActiveForm] = useState<ActiveForm>(null);
  const [videoLink, setVideoLink] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");

  const approveMutation = useTutorApproveSession();
  const rejectMutation = useTutorRejectSession();
  const completeMutation = useTutorCompleteSession();
  const cancelMutation = useTutorCancelSession();
  const generateMeetMutation = useGenerateGoogleMeet();

  if (!session) return null;

  const isPendingPayment = session.status === "PENDING";
  const isTutorReview = session.status === "TUTOR_REVIEW";
  const isApproved = session.status === "APPROVED";
  const isProcessing =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    completeMutation.isPending ||
    cancelMutation.isPending;

  async function handleApprove() {
    if (!videoLink.trim()) {
      toast.error("Please provide a video conferencing link");
      return;
    }
    try {
      await approveMutation.mutateAsync({ sessionId: session!.id, videoLink: videoLink.trim() });
      onOpenChange(false);
      resetState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve session");
    }
  }

  async function handleGenerateMeet() {
    try {
      const result = await generateMeetMutation.mutateAsync(session!.id);
      setVideoLink(result.meetLink);
      toast.success("Google Meet link generated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate Google Meet link");
    }
  }

  async function handleReject() {
    if (rejectionReason.trim().length < 10) {
      toast.error("Please provide a detailed reason (at least 10 characters)");
      return;
    }
    try {
      await rejectMutation.mutateAsync({ sessionId: session!.id, rejectionReason: rejectionReason.trim() });
      onOpenChange(false);
      resetState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject session");
    }
  }

  async function handleCancel() {
    try {
      await cancelMutation.mutateAsync({
        sessionId: session!.id,
        cancellationReason: cancellationReason.trim() || undefined,
      });
      onOpenChange(false);
      resetState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel session");
    }
  }

  async function handleComplete() {
    try {
      await completeMutation.mutateAsync(session!.id);
      onOpenChange(false);
      resetState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark session as completed");
    }
  }

  function resetState() {
    setActiveForm(null);
    setVideoLink("");
    setRejectionReason("");
    setCancellationReason("");
  }

  function handleOpenChange(newOpen: boolean) {
    if (!newOpen) resetState();
    onOpenChange(newOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isPendingPayment ? "Session Details" : "Manage Session"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Session Details */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-sm text-muted-foreground">Learner</p>
              <p className="font-medium">{session.user?.fullName || "Unknown"}</p>
              <p className="text-sm text-muted-foreground">{session.user?.email}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Session Type</p>
              <p className="font-medium">{formatSessionType(session.sessionType)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Date</p>
              <p className="font-medium">{formatSessionDateLong(session.preferredDate, systemTz)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">
                Time{" "}
                <span className="text-xs font-normal text-muted-foreground/70">
                  ({getTimezoneAbbr(systemTz)})
                </span>
              </p>
              <p className="font-medium">{formatSessionTime(session.preferredTime, systemTz)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Duration</p>
              <p className="font-medium">
                {session.hoursBooked != null
                  ? `${session.hoursBooked}h`
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <Badge className={getSessionStatusColor(session.status)}>
                {session.status === "TUTOR_REVIEW"
                  ? "Awaiting Your Review"
                  : session.status === "PENDING"
                  ? getPendingStatusLabel(session.sessionCategory, session.payment)
                  : session.status}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Category</p>
              <p className="font-medium">
                {session.sessionCategory === "PROGRAM" ? "Course" : "General"}
              </p>
            </div>
          </div>

          {/* Course */}
          {session.programme && (
            <div>
              <p className="text-sm text-muted-foreground">Course</p>
              <p className="font-medium">{session.programme.title}</p>
            </div>
          )}

          {/* Notes */}
          {session.notes && (
            <div>
              <p className="mb-1 text-sm font-medium text-muted-foreground">Learner Notes</p>
              <div className="rounded-lg border bg-muted/50 p-4">
                <p className="text-sm text-foreground">{session.notes}</p>
              </div>
            </div>
          )}

          {/* Participants */}
          {session.sessionType === "GROUP" && (
            <div>
              <p className="mb-1 text-sm font-medium text-muted-foreground">
                Participants ({session.participantEmails?.length ?? 0})
              </p>
              {session.participantEmails && session.participantEmails.length > 0 ? (
                <ul className="rounded-lg border bg-muted/50 divide-y text-sm">
                  {session.participantEmails.map((email, i) => (
                    <li key={i} className="px-4 py-2 text-foreground">{email}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground italic">No participants added</p>
              )}
            </div>
          )}
          {session.videoLink && (
            <div>
              <p className="mb-1 text-sm font-medium text-muted-foreground">Meeting Link</p>
              <a
                href={session.videoLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary underline break-all"
              >
                {session.videoLink}
              </a>
            </div>
          )}

          {/* Rejection Reason */}
          {session.status === "REJECTED" && session.rejectionReason && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-medium text-red-800">Rejection Reason</p>
              <p className="mt-1 text-sm text-red-700">{session.rejectionReason}</p>
            </div>
          )}

          {/* ── PENDING PAYMENT: read-only notice ── */}
          {isPendingPayment && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-medium text-amber-800">Awaiting Payment Approval</p>
              <p className="mt-1 text-sm text-amber-700">
                The learner has submitted their payment proof. Once admin approves the payment, you will be able to manage this session.
              </p>
            </div>
          )}

          {/* ── TUTOR REVIEW ACTIONS: approve, reject ── */}
          {isTutorReview && (
            <div className="space-y-4 border-t pt-4">
              {activeForm === "reject" ? (
                <div className="space-y-3">
                  <Label htmlFor="rejectionReason">Reason for Rejection</Label>
                  <Textarea
                    id="rejectionReason"
                    placeholder="Please explain why you cannot conduct this session (minimum 10 characters)..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    rows={3}
                    disabled={isProcessing}
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      onClick={handleReject}
                      disabled={isProcessing || rejectionReason.trim().length < 10}
                    >
                      {rejectMutation.isPending ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Rejecting...</>
                      ) : "Confirm Reject"}
                    </Button>
                    <Button variant="outline" onClick={() => setActiveForm(null)} disabled={isProcessing}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : activeForm === "approve" ? (
                <div className="space-y-3">
                  <Label htmlFor="videoLink">Video Conferencing Link</Label>
                  <div className="flex gap-2">
                    <Input
                      id="videoLink"
                      type="url"
                      placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                      value={videoLink}
                      onChange={(e) => setVideoLink(e.target.value)}
                      disabled={isProcessing || generateMeetMutation.isPending}
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleGenerateMeet}
                      disabled={isProcessing || generateMeetMutation.isPending}
                    >
                      {generateMeetMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <><Video className="mr-2 h-4 w-4" />Generate Meet</>
                      )}
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Paste a link manually or click Generate Meet to create a Google Meet automatically.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleApprove}
                      disabled={isProcessing || !videoLink.trim()}
                      className="bg-success hover:bg-success-hover"
                    >
                      {approveMutation.isPending ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Approving...</>
                      ) : "Approve Session"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => { setActiveForm(null); setVideoLink(""); }}
                      disabled={isProcessing}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 flex-wrap">
                  <Button
                    onClick={() => {
                      if (session.videoLink) setVideoLink(session.videoLink);
                      setActiveForm("approve");
                    }}
                    disabled={isProcessing}
                    className="bg-success text-success-foreground hover:bg-success-hover"
                  >
                    <Check className="mr-2 h-4 w-4" />
                    Accept Session
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setActiveForm("reject")}
                    disabled={isProcessing}
                  >
                    <X className="mr-2 h-4 w-4" />
                    Reject Session
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* ── APPROVED ACTIONS: complete, cancel ── */}
          {isApproved && (
            <div className="space-y-4 border-t pt-4">
              {activeForm === "cancel" ? (
                <div className="space-y-3">
                  <Label htmlFor="cancellationReason">
                    Cancellation Reason{" "}
                    <span className="text-muted-foreground font-normal">(optional)</span>
                  </Label>
                  <Textarea
                    id="cancellationReason"
                    placeholder="Provide a reason for the learner (optional)..."
                    value={cancellationReason}
                    onChange={(e) => setCancellationReason(e.target.value)}
                    rows={3}
                    disabled={isProcessing}
                  />
                  <div className="flex gap-2">
                    <Button variant="destructive" onClick={handleCancel} disabled={isProcessing}>
                      {cancelMutation.isPending ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Cancelling...</>
                      ) : "Confirm Cancellation"}
                    </Button>
                    <Button variant="outline" onClick={() => setActiveForm(null)} disabled={isProcessing}>
                      Back
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 flex-wrap">
                  <Button
                    onClick={handleComplete}
                    disabled={isProcessing}
                    className="bg-success text-success-foreground hover:bg-success-hover"
                  >
                    {completeMutation.isPending ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Completing...</>
                    ) : (
                      <><CheckCircle2 className="mr-2 h-4 w-4" />Mark as Completed</>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setActiveForm("cancel")}
                    disabled={isProcessing}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Cancel Session
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
