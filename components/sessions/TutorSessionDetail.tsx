"use client";

import { Calendar, Clock, User, Video, BookOpen } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSessionDetail } from "@/hooks/api/use-sessions";
import {
  getSessionStatusColor,
  formatSessionType,
} from "@/components/admin/sessions/session-utils";
import { isInJoinWindow } from "@/lib/utils/session-helpers";
import {
  formatSessionDateLong,
  formatSessionTime,
  getSystemTimezone,
  getTimezoneAbbr,
} from "@/lib/utils/tz";

const systemTz = getSystemTimezone();

interface TutorSessionDetailProps {
  sessionId: string | null;
  open: boolean;
  onClose: () => void;
}

export function TutorSessionDetail({
  sessionId,
  open,
  onClose,
}: TutorSessionDetailProps) {
  const { data: session, isLoading } = useSessionDetail(sessionId);

  function handleOpenChange(newOpen: boolean) {
    if (!newOpen) onClose();
  }

  const inJoinWindow =
    session?.status === "APPROVED" &&
    session.videoLink &&
    isInJoinWindow(session.preferredDate, session.preferredTime);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Session Details</DialogTitle>
        </DialogHeader>

        {isLoading || !session ? (
          <div className="space-y-4 py-4">
            <div className="h-4 w-48 animate-pulse rounded bg-muted" />
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="h-4 w-64 animate-pulse rounded bg-muted" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Learner Info */}
            <div className="flex items-start gap-4 rounded-lg border bg-muted/30 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <User className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {session.user?.fullName || "Unknown Learner"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {session.user?.email}
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {session.learnerAssessment ? (
                    <span className="flex items-center gap-1">
                      <BookOpen className="h-3 w-3" />
                      Level: {session.learnerAssessment.level} (Score:{" "}
                      {session.learnerAssessment.score})
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <BookOpen className="h-3 w-3" />
                      No assessment yet
                    </span>
                  )}
                  <span>
                    {session.learnerCompletedSessions} completed session
                    {session.learnerCompletedSessions !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* Session Details Grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">Session Type</p>
                <p className="font-medium">
                  {formatSessionType(session.sessionType)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge
                  className={`${getSessionStatusColor(session.status)} border`}
                  variant="outline"
                >
                  {session.status}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Date</p>
                <p className="flex items-center gap-1 font-medium">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  {formatSessionDateLong(session.preferredDate, systemTz)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Time{" "}
                  <span className="text-xs font-normal text-muted-foreground/70">
                    ({getTimezoneAbbr(systemTz)})
                  </span>
                </p>
                <p className="flex items-center gap-1 font-medium">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  {formatSessionTime(session.preferredTime, systemTz)}
                </p>
              </div>
            </div>

            {/* Notes */}
            {session.notes && (
              <div>
                <p className="mb-1 text-sm font-medium text-muted-foreground">
                  Learner Notes
                </p>
                <div className="rounded-lg border bg-muted/50 p-4">
                  <p className="text-sm text-foreground">{session.notes}</p>
                </div>
              </div>
            )}

            {/* Video Link / Join Button */}
            {session.videoLink && (
              <div>
                {inJoinWindow ? (
                  <Button
                    className="w-full bg-success hover:bg-success-hover text-white"
                    asChild
                  >
                    <a
                      href={session.videoLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Video className="mr-2 h-4 w-4" />
                      Join Session
                    </a>
                  </Button>
                ) : (
                  <div>
                    <p className="mb-1 text-sm font-medium text-muted-foreground">
                      Video Link
                    </p>
                    <a
                      href={session.videoLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary underline"
                    >
                      {session.videoLink}
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
