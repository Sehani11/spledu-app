"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Users, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useAvailableSlots, type SlotData } from "@/hooks/api/use-session-slots";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  formatSessionDateLong,
  getSystemTimezone,
  getTimezoneAbbr,
} from "@/lib/utils/tz";

const systemTz = getSystemTimezone();

interface SlotCalendarProps {
  sessionType?: "ONE_ON_ONE" | "GROUP";
  selectedSlotId: string | null;
  onSelectSlot: (slot: SlotData) => void;
}

function groupSlotsByDate(slots: SlotData[]): Map<string, SlotData[]> {
  const map = new Map<string, SlotData[]>();
  for (const slot of slots) {
    const dateKey = slot.date.split("T")[0];
    if (!map.has(dateKey)) map.set(dateKey, []);
    map.get(dateKey)!.push(slot);
  }
  return map;
}

function formatDateHeading(dateStr: string): string {
  // Use noon UTC so the date is unambiguous across all timezones when
  // interpreted in SYSTEM_TIMEZONE.
  return formatSessionDateLong(dateStr + "T12:00:00Z", systemTz);
}

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}

export function SlotCalendar({
  sessionType,
  selectedSlotId,
  onSelectSlot,
}: SlotCalendarProps) {
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());

  const { data: slots, isLoading, isError } = useAvailableSlots({ sessionType });

  const slotsByDate = useMemo(
    () => groupSlotsByDate(slots ?? []),
    [slots]
  );

  // All unique month keys that have slots
  const monthsWithSlots = useMemo(() => {
    const keys = new Set<string>();
    for (const dateKey of slotsByDate.keys()) {
      keys.add(dateKey.slice(0, 7)); // "YYYY-MM"
    }
    return keys;
  }, [slotsByDate]);

  const currentMonthKey = getMonthKey(new Date(currentYear, currentMonth, 1));

  // Dates in current month that have slots
  const datesInCurrentMonth = useMemo(() => {
    return Array.from(slotsByDate.keys()).filter((d) =>
      d.startsWith(currentMonthKey)
    );
  }, [slotsByDate, currentMonthKey]);

  function prevMonth() {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
        Failed to load available slots. Please try again.
      </div>
    );
  }

  if (!slots || slots.length === 0) {
    return (
      <div className="rounded-lg border bg-muted/50 p-8 text-center">
        <Clock className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium text-foreground">No available slots</p>
        <p className="mt-1 text-sm text-muted-foreground">
          There are no available time slots at the moment. Please check back
          later.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="icon"
          onClick={prevMonth}
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="font-semibold text-foreground">
          {formatMonthLabel(currentYear, currentMonth)}
        </span>
        <Button
          variant="outline"
          size="icon"
          onClick={nextMonth}
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Slots for current month */}
      {datesInCurrentMonth.length === 0 ? (
        <div className="rounded-lg border bg-muted/50 p-6 text-center text-sm text-muted-foreground">
          No available slots in{" "}
          {formatMonthLabel(currentYear, currentMonth)}.
          {monthsWithSlots.size > 0 && " Try navigating to another month."}
        </div>
      ) : (
        <div className="space-y-4">
          {datesInCurrentMonth.sort().map((dateKey) => {
            const daySlots = slotsByDate.get(dateKey) ?? [];
            return (
              <div key={dateKey}>
                <h4 className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  {formatDateHeading(dateKey)}
                  <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-normal">
                    {getTimezoneAbbr(systemTz)}
                  </span>
                </h4>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {daySlots
                    .sort((a, b) => a.startTime.localeCompare(b.startTime))
                    .map((slot) => {
                      const isSelected = selectedSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => onSelectSlot(slot)}
                          className={cn(
                            "flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-all hover:border-primary hover:bg-primary/5",
                            isSelected
                              ? "border-primary bg-primary/10 ring-1 ring-primary"
                              : "border-border bg-card"
                          )}
                        >
                          <span className="text-sm font-semibold text-foreground">
                            {slot.startTime} – {slot.endTime}
                          </span>
                          <Badge
                            variant="secondary"
                            className="flex items-center gap-1 px-1.5 py-0 text-xs"
                          >
                            {slot.sessionType === "ONE_ON_ONE" ? (
                              <User className="h-3 w-3" />
                            ) : (
                              <Users className="h-3 w-3" />
                            )}
                            {slot.sessionType === "ONE_ON_ONE"
                              ? "1-on-1"
                              : "Group"}
                          </Badge>
                        </button>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
