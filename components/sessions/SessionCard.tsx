"use client";

import { useState } from "react";
import { BookOpen, Calendar, Clock, ExternalLink, Video, X } from "lucide-react";

import type { SessionData } from "@/hooks/api/use-sessions";
import { useCancelSession } from "@/hooks/api/use-sessions";
import { useToast } from "@/hooks/use-toast";
import { isInJoinWindow } from "@/lib/utils/session-helpers";
import {
  formatSessionDateShort,
  formatSessionTime,
  getSystemTimezone,
} from "@/lib/utils/tz";
import {
  getSessionStatusColor,
  formatSessionType,
} from "@/components/admin/sessions/session-utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

function getStatusLabel(status: SessionData["status"]): string {
  switch (status) {
    case "PAYMENT_PENDING":
      return "Awaiting Payment";
    case "PENDING":
      return "Awaiting Approval";
    case "APPROVED":
      return "Approved";
    case "REJECTED":
      return "Rejected";
    case "COMPLETED":
      return "Completed";
    default:
      return status;
  }
}

const systemTz = getSystemTimezone();

interface SessionCardProps {
  session: SessionData;
  variant?: "full" | "compact";
  isPast?: boolean;
  onClick?: () => void;
}

export function SessionCard({
  session,
  variant = "full",
  isPast = false,
  onClick,
}: SessionCardProps) {
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const { mutate: cancelSession, isPending: isCancelling } = useCancelSession();
  const { toast } = useToast();

  const canCancel =
    !isPast &&
    (session.status === "PENDING" || session.status === "APPROVED");

  const handleCancel = () => {
    cancelSession(
      { sessionId: session.id, cancellationReason: cancellationReason || undefined },
      {
        onSuccess: () => {
          setShowCancelDialog(false);
          setCancellationReason("");
          toast({ title: "Session cancelled", description: "Your session has been cancelled successfully." });
        },
        onError: (err: Error) => {
          toast({ title: "Failed to cancel", description: err.message, variant: "destructive" });
        },
      }
    );
  };

  const inJoinWindow =
    session.status === "APPROVED" &&
    session.videoLink &&
    isInJoinWindow(session.preferredDate, session.preferredTime);

  const showSubtleLink =
    session.status === "APPROVED" && session.videoLink && !inJoinWindow;

  const isCompact = variant === "compact";
  const statusColor = getSessionStatusColor(session.status);
  const programme = session.programme ?? session.payment?.programme ?? null;

  return (
    <>
    <Card
      className={`gap-0 py-0 ${isPast ? "opacity-70" : ""} ${onClick ? "cursor-pointer hover:border-primary/30 transition-colors" : ""}`}
      onClick={onClick}
    >
      <CardContent
        className={`flex flex-col gap-3 ${isCompact ? "p-3" : "p-4"} sm:flex-row sm:items-center sm:justify-between`}
      >
        <div className="flex items-center gap-4">
          <div
            className={`flex ${isCompact ? "h-8 w-8" : "h-10 w-10"} shrink-0 items-center justify-center rounded-lg ${
              isPast ? "bg-secondary" : "bg-primary/10"
            }`}
          >
            <Video
              className={`${isCompact ? "h-4 w-4" : "h-5 w-5"} ${
                isPast ? "text-muted-foreground" : "text-primary"
              }`}
            />
          </div>
          <div className="min-w-0">
            <h4
              className={`${isCompact ? "text-xs" : "text-sm"} font-semibold text-foreground`}
            >
              {formatSessionType(session.sessionType)} Session
              {session.tutor?.fullName && (
                <span className="ml-2 font-normal text-muted-foreground">
                  with {session.tutor.fullName}
                </span>
              )}
            </h4>
            <div
              className={`flex flex-wrap items-center gap-3 ${isCompact ? "text-[11px]" : "text-xs"} text-muted-foreground`}
            >
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatSessionDateShort(session.preferredDate, systemTz)}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatSessionTime(session.preferredTime, systemTz)}
              </span>
              {(() => {
                let durationLabel: string | null = null;
                if (session.hoursBooked != null) {
                  const hrs = session.hoursBooked;
                  durationLabel = hrs === 1 ? "1 hr" : hrs % 1 === 0 ? `${hrs} hrs` : `${hrs * 60} min`;
                } else if (session.slot?.startTime && session.slot?.endTime) {
                  const [sh, sm] = session.slot.startTime.split(":").map(Number);
                  const [eh, em] = session.slot.endTime.split(":").map(Number);
                  const mins = (eh * 60 + em) - (sh * 60 + sm);
                  if (mins > 0) durationLabel = mins < 60 ? `${mins} min` : mins % 60 === 0 ? `${mins / 60} hr${mins / 60 !== 1 ? "s" : ""}` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
                }
                return durationLabel ? (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {durationLabel}
                  </span>
                ) : null;
              })()}
              <span className="flex items-center gap-1">
                <BookOpen className="h-3 w-3" />
                {programme ? programme.title : "Consultation"}
              </span>
            </div>
            {/* Show learner name for tutor variant */}
            {session.user?.fullName && variant === "compact" && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Learner: {session.user.fullName}
              </p>
            )}
            {session.notes && variant === "compact" && (
              <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">
                {session.notes.length > 100
                  ? `${session.notes.slice(0, 100)}...`
                  : session.notes}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge className={`${statusColor} border text-[11px]`} variant="outline">
            {getStatusLabel(session.status)}
          </Badge>

          {inJoinWindow && (
            <Button
              size="sm"
              className="bg-success hover:bg-success-hover text-white"
              asChild
              onClick={(e) => e.stopPropagation()}
            >
              <a
                href={session.videoLink!}
                target="_blank"
                rel="noopener noreferrer"
              >
                Join Session
              </a>
            </Button>
          )}

          {showSubtleLink && !isPast && (
            <a
              href={session.videoLink!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink className="h-3 w-3" />
              Session link
            </a>
          )}

          {canCancel && (
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={(e) => {
                e.stopPropagation();
                setShowCancelDialog(true);
              }}
            >
              <X className="h-3 w-3 mr-1" />
              Cancel
            </Button>
          )}
        </div>
      </CardContent>

      {session.status === "REJECTED" && session.rejectionReason && (
        <div className="border-t border-red-200 bg-red-50 px-4 py-2">
          <p className="text-xs text-red-700">
            <span className="font-medium">Reason:</span>{" "}
            {session.rejectionReason}
          </p>
        </div>
      )}
    </Card>

    <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel Session</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to cancel this session? This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Textarea
          placeholder="Reason for cancellation (optional)"
          value={cancellationReason}
          onChange={(e) => setCancellationReason(e.target.value)}
          className="mt-1"
          rows={3}
        />
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => setCancellationReason("")}>
            Keep Session
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleCancel}
            disabled={isCancelling}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isCancelling ? "Cancelling…" : "Yes, Cancel"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
