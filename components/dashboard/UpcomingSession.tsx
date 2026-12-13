"use client";

import Link from "next/link";
import { Plus } from "lucide-react";

import { useSessions } from "@/hooks/api/use-sessions";
import { isUpcomingSession } from "@/lib/utils/session-helpers";
import { SessionCard } from "@/components/sessions/SessionCard";
import { EmptySessionState } from "@/components/sessions/EmptySessionState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const UpcomingSession = () => {
  const { data: sessionsData, isLoading } = useSessions(undefined, 1, 50);
  const sessions = sessionsData?.sessions ?? [];

  const upcoming =
    sessions.filter((s) => {
      if (s.status === "COMPLETED" || s.status === "REJECTED") return false;
      if (s.status === "PENDING") return true;
      return isUpcomingSession(s.preferredDate, s.preferredTime);
    }) ?? [];

  // Sort soonest first, then show max 3
  upcoming.sort(
    (a, b) =>
      new Date(a.preferredDate).getTime() - new Date(b.preferredDate).getTime()
  );
  const displaySessions = upcoming.slice(0, 3);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="gap-0 py-0">
            <CardContent className="flex items-center gap-4 p-3">
              <div className="h-8 w-8 animate-pulse rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-24 animate-pulse rounded bg-muted" />
                <div className="h-3 w-16 animate-pulse rounded bg-muted" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (displaySessions.length === 0) {
    return (
      <EmptySessionState
        message="No upcoming sessions yet."
        ctaLabel="Request a Session"
        ctaHref="/sessions/request"
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {displaySessions.map((session) => (
        <SessionCard key={session.id} session={session} variant="compact" />
      ))}
    </div>
  );
};
