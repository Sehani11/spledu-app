"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useTutorAvailability,
  useTutorBookedSlots,
  useTutorActiveHolds,
  type BookedSlotData,
  type ActiveHoldData,
} from "@/hooks/api/use-tutor-availability";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  formatSessionDateLong,
  getSystemTimezone,
  getTimezoneAbbr,
} from "@/lib/utils/tz";

const systemTz = getSystemTimezone();
const WEEKS_AHEAD = 8;

export interface AvailabilitySlot {
  date: string;       // "YYYY-MM-DD"
  startTime: string;  // "HH:mm"
  endTime: string;    // "HH:mm"
  hoursBooked: number;
}

interface TutorAvailabilityCalendarProps {
  tutorId: string;
  selectedSlot: AvailabilitySlot | null;
  onSelectSlot: (slot: AvailabilitySlot) => void;
  maxHours?: number; // max hours the learner may book in one session (from programme or remaining)
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function generateDatesForDay(dayOfWeek: number, weeksAhead: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const cursor = new Date(today);
  const limit = new Date(today);
  limit.setDate(today.getDate() + weeksAhead * 7);
  while (cursor <= limit) {
    if (cursor.getDay() === dayOfWeek) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      dates.push(`${y}-${m}-${d}`);
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function formatMonthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}

function format12h(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const ampm = h < 12 ? "AM" : "PM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

// ─── Compute blocked ranges on a date ────────────────────────────────────────

interface BlockedRange {
  startMins: number;
  endMins: number;
}

function getBlockedRanges(
  date: string,
  bookedSlots: BookedSlotData[],
  activeHolds: ActiveHoldData[]
): BlockedRange[] {
  const ranges: BlockedRange[] = [];
  for (const s of bookedSlots) {
    const slotDate = s.preferredDate.split("T")[0];
    if (slotDate !== date) continue;
    const startMins = timeToMinutes(s.preferredTime);
    const durationMins = s.hoursBooked != null ? Math.round(s.hoursBooked * 60) : 60;
    ranges.push({ startMins, endMins: startMins + durationMins });
  }
  for (const h of activeHolds) {
    if (h.date !== date) continue;
    ranges.push({ startMins: timeToMinutes(h.startTime), endMins: timeToMinutes(h.endTime) });
  }
  return ranges;
}

function isTimeBlocked(startMins: number, endMins: number, blocked: BlockedRange[]): boolean {
  for (const b of blocked) {
    if (startMins < b.endMins && endMins > b.startMins) return true;
  }
  return false;
}

// ─── Date availability info ──────────────────────────────────────────────────

interface DateAvailability {
  date: string;
  windowStart: string; // HH:mm
  windowEnd: string;   // HH:mm
  blockedRanges: BlockedRange[];
  // Available hourly start times (those that have at least 1h free before window end or next block)
  availableStartTimes: string[];
}

// ─── Sub-component: Slot picker for a single date ───────────────────────────

function DateSlotPicker({
  info,
  maxHours,
  selectedSlot,
  onSelect,
}: {
  info: DateAvailability;
  maxHours: number;
  selectedSlot: AvailabilitySlot | null;
  onSelect: (slot: AvailabilitySlot) => void;
}) {
  const [selectedStart, setSelectedStart] = useState<string | null>(
    selectedSlot?.date === info.date ? selectedSlot.startTime : null
  );
  const [selectedHours, setSelectedHours] = useState<number | null>(
    selectedSlot?.date === info.date ? selectedSlot.hoursBooked : null
  );

  const windowEndMins = timeToMinutes(info.windowEnd);

  // Given a start time, compute max continuous hours before next block / window end
  function maxContinuousHours(startTime: string): number {
    const startMins = timeToMinutes(startTime);
    let endMins = windowEndMins;
    for (const b of info.blockedRanges) {
      if (b.startMins > startMins && b.startMins < endMins) {
        endMins = b.startMins;
      }
    }
    return Math.floor((endMins - startMins) / 60);
  }

  function handleStartSelect(start: string) {
    setSelectedStart(start);
    setSelectedHours(null); // reset duration when start changes
  }

  function handleDurationSelect(hours: number) {
    if (!selectedStart) return;
    setSelectedHours(hours);
    const endMins = timeToMinutes(selectedStart) + hours * 60;
    const endTime = minutesToTime(endMins);
    onSelect({
      date: info.date,
      startTime: selectedStart,
      endTime,
      hoursBooked: hours,
    });
  }

  const durationOptions = selectedStart
    ? Array.from(
        { length: Math.min(maxContinuousHours(selectedStart), maxHours) },
        (_, i) => i + 1
      )
    : [];

  const isThisDateSelected = selectedSlot?.date === info.date;

  return (
    <div className="space-y-4">
      {/* Blocked time indicator */}
      {info.blockedRanges.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {info.blockedRanges.map((b, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-xs text-red-600 border border-red-200"
            >
              <AlertCircle className="h-3 w-3" />
              {format12h(minutesToTime(b.startMins))} – {format12h(minutesToTime(b.endMins))} booked
            </span>
          ))}
        </div>
      )}

      {/* Step 1: Pick start time */}
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Select start time
        </p>
        <div className="flex flex-wrap gap-2">
          {info.availableStartTimes.map((t) => {
            const isSelected = isThisDateSelected
              ? selectedSlot?.startTime === t
              : selectedStart === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => handleStartSelect(t)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm font-medium transition-all hover:border-primary hover:bg-primary/5",
                  isSelected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground"
                )}
              >
                {format12h(t)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Pick duration */}
      {(selectedStart || (isThisDateSelected && selectedSlot)) && (
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Duration ({selectedStart ?? selectedSlot?.startTime})
          </p>
          {durationOptions.length === 0 && selectedStart ? (
            <p className="text-sm text-muted-foreground italic">
              No available hours from this start time. Try another.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(durationOptions.length > 0
                ? durationOptions
                : selectedSlot?.date === info.date
                ? [selectedSlot.hoursBooked]
                : []
              ).map((h) => {
                const isHrSelected = isThisDateSelected
                  ? selectedSlot?.hoursBooked === h && selectedSlot?.startTime === (selectedStart ?? selectedSlot.startTime)
                  : selectedHours === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => handleDurationSelect(h)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-sm font-medium transition-all hover:border-primary hover:bg-primary/5",
                      isHrSelected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-card text-foreground"
                    )}
                  >
                    {h}h
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export function TutorAvailabilityCalendar({
  tutorId,
  selectedSlot,
  onSelectSlot,
  maxHours = 12,
}: TutorAvailabilityCalendarProps) {
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const rangeStart = today.toISOString().split("T")[0];
  const rangeEnd = new Date(today.getTime() + WEEKS_AHEAD * 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];

  const { data: availabilities, isLoading: availLoading } = useTutorAvailability(tutorId);
  const { data: bookedSlots, isLoading: bookedLoading } = useTutorBookedSlots(
    tutorId,
    rangeStart,
    rangeEnd
  );
  const { data: activeHolds } = useTutorActiveHolds(tutorId);

  const isLoading = availLoading || bookedLoading;

  // Build all available dates with their windows and blocked ranges
  const dateAvailabilities = useMemo<DateAvailability[]>(() => {
    const map = new Map<string, DateAvailability>();
    const now = new Date();

    for (const avail of availabilities ?? []) {
      if (!avail.isActive) continue;

      // Build the list of candidate dates for this availability entry
      let dates: string[];
      if (avail.type === "SPECIFIC_DATE") {
        dates = avail.specificDate ? [avail.specificDate] : [];
      } else {
        // RECURRING: generate dates for each selected day of week
        const allDates: string[] = [];
        for (const dow of avail.daysOfWeek) {
          for (const d of generateDatesForDay(dow, WEEKS_AHEAD)) {
            if (avail.repeatUntil && d > avail.repeatUntil) continue;
            if (avail.excludedDates.includes(d)) continue;
            allDates.push(d);
          }
        }
        dates = allDates;
      }

      for (const date of dates) {
        const windowStart = avail.startTime;
        const windowEnd = avail.endTime;
        const windowStartMins = timeToMinutes(windowStart);
        const windowEndMins = timeToMinutes(windowEnd);

        // Skip if window is in the past
        const windowDt = new Date(`${date}T${windowStart}:00`);
        if (windowDt <= now) continue;

        const blockedRanges = getBlockedRanges(date, bookedSlots ?? [], activeHolds ?? []);

        // Generate available hourly start times within the window
        const availableStartTimes: string[] = [];
        for (let mins = windowStartMins; mins < windowEndMins - 59; mins += 60) {
          const t = minutesToTime(mins);
          // Skip if already in the past
          const slotDt = new Date(`${date}T${t}:00`);
          if (slotDt <= now) continue;
          // Skip if this slot (1h) is fully blocked
          if (isTimeBlocked(mins, mins + 60, blockedRanges)) continue;
          availableStartTimes.push(t);
        }

        if (availableStartTimes.length === 0) continue;

        // Merge if multiple availability windows on the same day (take the first window)
        if (!map.has(date)) {
          map.set(date, {
            date,
            windowStart,
            windowEnd,
            blockedRanges,
            availableStartTimes,
          });
        } else {
          // Merge available start times and extend window if needed
          const existing = map.get(date)!;
          for (const t of availableStartTimes) {
            if (!existing.availableStartTimes.includes(t)) {
              existing.availableStartTimes.push(t);
            }
          }
          existing.availableStartTimes.sort();
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [availabilities, bookedSlots, activeHolds]);

  const currentMonthKey = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
  const datesInCurrentMonth = useMemo(
    () => dateAvailabilities.filter((d) => d.date.startsWith(currentMonthKey)),
    [dateAvailabilities, currentMonthKey]
  );

  const monthsWithSlots = useMemo(() => {
    const keys = new Set<string>();
    for (const d of dateAvailabilities) keys.add(d.date.slice(0, 7));
    return keys;
  }, [dateAvailabilities]);

  function prevMonth() {
    if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear((y) => y - 1); }
    else setCurrentMonth((m) => m - 1);
  }

  function nextMonth() {
    if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear((y) => y + 1); }
    else setCurrentMonth((m) => m + 1);
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner />
      </div>
    );
  }

  if (!availabilities?.length) {
    return (
      <div className="rounded-lg border bg-muted/50 p-8 text-center">
        <Clock className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium text-foreground">No availability set</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This tutor has not set their availability yet. Please try a different tutor or contact us.
        </p>
      </div>
    );
  }

  if (!dateAvailabilities.length) {
    return (
      <div className="rounded-lg border bg-muted/50 p-8 text-center">
        <Clock className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium text-foreground">No available slots</p>
        <p className="mt-1 text-sm text-muted-foreground">
          No available times in the next {WEEKS_AHEAD} weeks. Please try a different tutor or check back later.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <Button variant="outline" size="icon" onClick={prevMonth} aria-label="Previous month">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="font-semibold text-foreground">
          {formatMonthLabel(currentYear, currentMonth)}
        </span>
        <Button variant="outline" size="icon" onClick={nextMonth} aria-label="Next month">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {datesInCurrentMonth.length === 0 ? (
        <div className="rounded-lg border bg-muted/50 p-6 text-center text-sm text-muted-foreground">
          No available slots in {formatMonthLabel(currentYear, currentMonth)}.
          {monthsWithSlots.size > 0 && " Try navigating to another month."}
        </div>
      ) : (
        <div className="space-y-3">
          {datesInCurrentMonth.map((info) => {
            const isExpanded = expandedDate === info.date;
            const isSelectedDate = selectedSlot?.date === info.date;
            return (
              <div
                key={info.date}
                className={cn(
                  "rounded-lg border transition-all",
                  isSelectedDate
                    ? "border-primary/50 bg-primary/5"
                    : "border-border bg-card"
                )}
              >
                {/* Date header — click to expand/collapse */}
                <button
                  type="button"
                  onClick={() => setExpandedDate(isExpanded ? null : info.date)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                >
                  <div>
                    <span className="font-medium text-foreground">
                      {formatSessionDateLong(info.date + "T12:00:00Z", systemTz)}
                    </span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {getTimezoneAbbr(systemTz)}
                    </span>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      Available {format12h(info.windowStart)} – {format12h(info.windowEnd)}
                      {" · "}
                      {info.availableStartTimes.length} start time
                      {info.availableStartTimes.length !== 1 ? "s" : ""} free
                    </div>
                  </div>
                  {isSelectedDate && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                      {selectedSlot.hoursBooked}h selected
                    </span>
                  )}
                </button>

                {/* Expanded slot picker */}
                {(isExpanded || isSelectedDate) && (
                  <div className="border-t px-4 pb-4 pt-3">
                    <DateSlotPicker
                      info={info}
                      maxHours={maxHours}
                      selectedSlot={selectedSlot}
                      onSelect={(slot) => {
                        onSelectSlot(slot);
                        setExpandedDate(null);
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
