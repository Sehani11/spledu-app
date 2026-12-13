"use client";

import { useState } from "react";

import { useSessions } from "@/hooks/api/use-sessions";
import { isUpcomingSession } from "@/lib/utils/session-helpers";
import { SessionCard } from "@/components/sessions/SessionCard";
import { EmptySessionState } from "@/components/sessions/EmptySessionState";
import { TutorSessionDetail } from "@/components/sessions/TutorSessionDetail";
import { Card, CardContent } from "@/components/ui/card";

export function TutorSessionsDashboard() {
  const { data: sessionsData, isLoading } = useSessions(undefined, 1, 50);
  const sessions = sessionsData?.sessions ?? [];
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const upcoming =
    sessions.filter((s) => {
      if (s.status !== "APPROVED") return false;
      return isUpcomingSession(s.preferredDate, s.preferredTime);
    }) ?? [];

  // Sort soonest first
  upcoming.sort(
    (a, b) =>
      new Date(a.preferredDate).getTime() - new Date(b.preferredDate).getTime()
  );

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

  return (
    <>
      <div className="flex flex-col gap-3">
        {upcoming.length === 0 ? (
          <EmptySessionState message="No upcoming sessions assigned to you." />
        ) : (
          upcoming.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              variant="compact"
              onClick={() => setSelectedSessionId(session.id)}
            />
          ))
        )}
      </div>

      <TutorSessionDetail
        sessionId={selectedSessionId}
        open={!!selectedSessionId}
        onClose={() => setSelectedSessionId(null)}
      />
    </>
  );
}
