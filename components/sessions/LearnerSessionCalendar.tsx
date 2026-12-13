"use client";

import { createContext, useContext, useMemo, useRef, useEffect, useState } from "react";
import type { DayButtonProps } from "react-day-picker";
import { DayPicker } from "react-day-picker";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  Clock,
  Video,
  ExternalLink,
} from "lucide-react";

import type { SessionData } from "@/hooks/api/use-sessions";
import { getSystemTimezone, formatSessionTime } from "@/lib/utils/tz";
import {
  getSessionStatusColor,
  formatSessionType,
} from "@/components/admin/sessions/session-utils";
import { isInJoinWindow } from "@/lib/utils/session-helpers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const tz = getSystemTimezone();

function toDateKey(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: tz });
}

function sessionDateKey(utcStr: string): string {
  return new Date(utcStr).toLocaleDateString("en-CA", { timeZone: tz });
}

function getStatusLabel(status: SessionData["status"]): string {
  switch (status) {
    case "PENDING":
      return "Awaiting Approval";
    case "APPROVED":
      return "Approved";
    case "REJECTED":
      return "Rejected";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
    default:
      return status;
  }
}

const SessionsByDateContext = createContext<Map<string, SessionData[]>>(
  new Map()
);

function LearnerDayButton({
  day,
  modifiers,
  className,
  children,
  ...props
}: DayButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const sessionsByDate = useContext(SessionsByDateContext);

  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  const key = toDateKey(day.date);
  const daySessions = sessionsByDate.get(key) ?? [];
  const hasApproved = daySessions.some((s) => s.status === "APPROVED");
  const hasPending = daySessions.some((s) => s.status === "PENDING");
  const hasOther = daySessions.some(
    (s) => s.status !== "APPROVED" && s.status !== "PENDING"
  );

  return (
    <button
      ref={ref}
      data-day={day.date.toLocaleDateString()}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      className={cn(
        "flex flex-col items-center justify-center w-full min-w-8 aspect-square rounded-md text-sm font-normal transition-colors",
        "hover:bg-accent hover:text-accent-foreground",
        modifiers.selected &&
          "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
        modifiers.today &&
          !modifiers.selected &&
          "bg-accent text-accent-foreground font-semibold",
        modifiers.disabled &&
          "opacity-50 cursor-not-allowed pointer-events-none",
        modifiers.outside && "text-muted-foreground opacity-40",
        className
      )}
      {...props}
    >
      <span className="leading-none">{children}</span>
      {daySessions.length > 0 && (
        <div className="flex gap-0.5 mt-0.5">
          {hasApproved && (
            <span className="h-1 w-1 rounded-full bg-green-500" />
          )}
          {hasPending && (
            <span className="h-1 w-1 rounded-full bg-amber-500" />
          )}
          {hasOther && (
            <span className="h-1 w-1 rounded-full bg-slate-400" />
          )}
        </div>
      )}
    </button>
  );
}

function LearnerCalendarSessionItem({ session }: { session: SessionData }) {
  const statusColor = getSessionStatusColor(session.status);
  const inJoinWindow =
    session.status === "APPROVED" &&
    session.videoLink &&
    isInJoinWindow(session.preferredDate, session.preferredTime);
  const showLink =
    session.status === "APPROVED" && session.videoLink && !inJoinWindow;

  return (
    <Card className="py-0 gap-0">
      <CardContent className="flex items-center gap-4 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Video className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-foreground">
              {formatSessionType(session.sessionType)} Session
            </span>
            {session.tutor?.fullName && (
              <span className="text-sm text-muted-foreground">
                with {session.tutor.fullName}
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatSessionTime(session.preferredTime, tz)}
            </span>
            {session.programme?.title && (
              <span className="text-xs text-muted-foreground">
                {session.programme.title}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge
            className={`${statusColor} border text-[11px]`}
            variant="outline"
          >
            {getStatusLabel(session.status)}
          </Badge>
          {inJoinWindow && (
            <Button
              size="sm"
              className="bg-success hover:bg-success-hover text-white"
              asChild
            >
              <a
                href={session.videoLink!}
                target="_blank"
                rel="noopener noreferrer"
              >
                Join
              </a>
            </Button>
          )}
          {showLink && (
            <a
              href={session.videoLink!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
            >
              <ExternalLink className="h-3 w-3" />
              Link
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface LearnerSessionCalendarProps {
  sessions: SessionData[];
}

export function LearnerSessionCalendar({
  sessions,
}: LearnerSessionCalendarProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, SessionData[]>();
    for (const s of sessions) {
      if (s.status === "CANCELLED" || s.status === "REJECTED") continue;
      const key = sessionDateKey(s.preferredDate);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return map;
  }, [sessions]);

  const selectedKey = toDateKey(selectedDate);
  const selectedSessions = useMemo(
    () =>
      (sessionsByDate.get(selectedKey) ?? []).sort((a, b) =>
        a.preferredTime.localeCompare(b.preferredTime)
      ),
    [sessionsByDate, selectedKey]
  );

  return (
    <SessionsByDateContext.Provider value={sessionsByDate}>
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-8 lg:items-start">
        {/* Calendar */}
        <div className="shrink-0">
          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <DayPicker
              mode="single"
              selected={selectedDate}
              onSelect={(date) => date && setSelectedDate(date)}
              showOutsideDays
              classNames={{
                root: "relative w-fit",
                months: "flex flex-col gap-4",
                month: "flex flex-col gap-4",
                nav: "flex items-center gap-1 w-full absolute top-0 inset-x-0 justify-between",
                button_previous: cn(
                  buttonVariants({ variant: "ghost" }),
                  "h-8 w-8 p-0 select-none"
                ),
                button_next: cn(
                  buttonVariants({ variant: "ghost" }),
                  "h-8 w-8 p-0 select-none"
                ),
                month_caption:
                  "flex items-center justify-center h-8 px-8 font-medium text-sm",
                weekdays: "flex",
                weekday:
                  "flex-1 text-center text-xs text-muted-foreground font-normal pb-1 select-none",
                weeks: "flex flex-col gap-1 mt-2",
                week: "flex w-full gap-1",
                day: "flex-1",
              }}
              components={{
                DayButton: LearnerDayButton,
                Chevron: ({ orientation }) =>
                  orientation === "left" ? (
                    <ChevronLeftIcon className="h-4 w-4" />
                  ) : (
                    <ChevronRightIcon className="h-4 w-4" />
                  ),
              }}
            />
            {/* Legend */}
            <div className="mt-3 flex flex-wrap gap-3 border-t pt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                Approved
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Pending
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="mt-2 w-full"
            onClick={() => setSelectedDate(new Date())}
          >
            Today
          </Button>
        </div>

        {/* Day detail panel */}
        <div className="flex-1 min-w-0">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-foreground">
              {selectedDate.toLocaleDateString("en-GB", {
                timeZone: tz,
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </h3>
            <p className="text-sm text-muted-foreground">
              {selectedSessions.length === 0
                ? "No sessions on this day"
                : `${selectedSessions.length} session${selectedSessions.length === 1 ? "" : "s"}`}
            </p>
          </div>

          {selectedSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
              <CalendarIcon className="h-8 w-8 text-muted-foreground/40" />
              <p className="mt-2 text-sm text-muted-foreground">
                No sessions on this day
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {selectedSessions.map((session) => (
                <LearnerCalendarSessionItem key={session.id} session={session} />
              ))}
            </div>
          )}
        </div>
      </div>
    </SessionsByDateContext.Provider>
  );
}
