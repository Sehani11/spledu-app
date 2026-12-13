"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Lock,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { useRequireAuth } from "@/providers/AuthProvider";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

import { ProgrammeCombobox } from "@/components/shared/ProgrammeCombobox";

import { useProgrammes } from "@/hooks/api/use-programmes";
import { useProgrammeTutors, type ProgrammeTutor } from "@/hooks/api/use-tutor-assignments";
import {
  useTutorAvailability,
  useTutorBookedSlots,
  type TutorAvailabilityData,
  type BookedSlotData,
} from "@/hooks/api/use-tutor-availability";
import { useMyEnrollments, type EnrollmentData } from "@/hooks/api/use-enrollments";
import { useCreateBooking, type BookingSessionInput } from "@/hooks/api/use-bookings";
import {
  useBankDetails,
  useCreatePayment,
  useCreateCheckoutSession,
} from "@/hooks/api/use-payments";
import { PaymentProofUpload } from "@/components/payments/PaymentProofUpload";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const isGatewayMode =
  process.env.NEXT_PUBLIC_PAYMENT_METHOD === "payment_gateway";

// ---------------------------------------------------------------------------
// Step Indicator
// ---------------------------------------------------------------------------

function StepIndicator({
  currentStep,
  totalSteps,
}: {
  currentStep: number;
  totalSteps: number;
}) {
  const labels = ["Programme", "Tutor", "Schedule", "Payment"];
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: totalSteps }, (_, i) => {
        const step = i + 1;
        const done = step < currentStep;
        const active = step === currentStep;
        return (
          <div key={step} className="flex items-center gap-2">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                done
                  ? "bg-primary text-primary-foreground"
                  : active
                    ? "border-2 border-primary text-primary"
                    : "border border-muted-foreground/40 text-muted-foreground"
              }`}
            >
              {done ? <CheckCircle2 className="h-4 w-4" /> : step}
            </div>
            <span
              className={`hidden text-sm sm:inline ${active ? "font-medium text-foreground" : "text-muted-foreground"}`}
            >
              {labels[i]}
            </span>
            {step < totalSteps && (
              <div className="mx-1 h-px w-6 bg-border sm:w-10" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 1 — Select Programme
// ---------------------------------------------------------------------------

function ProgrammeStep({
  initialProgrammeId,
  onContinue,
}: {
  initialProgrammeId?: string | null;
  onContinue: (programme: {
    id: string;
    title: string;
    price: number;
    sessionTimePeriod: number;
    liveHourlyRate: number | null;
  }) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    initialProgrammeId ?? null
  );
  const { data: programmes, isLoading } = useProgrammes();

  const selected = programmes?.find((p) => p.id === selectedId);
  const hasAssignedTutors = (selected?.assignedTutorCount ?? 0) > 0;
  // liveSessionDurationHours is what admins set; sessionTimePeriod is a fallback
  const selectedHours = selected
    ? (selected.liveSessionDurationHours ?? selected.sessionTimePeriod)
    : null;

  function handleContinue() {
    if (!selected || !selectedHours || !hasAssignedTutors) return;
    onContinue({
      id: selected.id,
      title: selected.title,
      price: selected.price,
      sessionTimePeriod: selectedHours,
      liveHourlyRate: selected.liveHourlyRate ?? null,
    });
  }

  // Filter to only programmes that have live session hours configured, a price set, and at least one tutor assigned
  const bookableProgrammes = programmes?.filter((p) => {
    const hours = p.liveSessionDurationHours ?? p.sessionTimePeriod;
    return hours && hours > 0 && !!p.liveHourlyRate && p.assignedTutorCount > 0;
  });

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle className="text-base">Select Programme</CardTitle>
        <CardDescription>
          Choose the programme you want to book sessions for.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ProgrammeCombobox
          programmes={bookableProgrammes}
          value={selectedId}
          onValueChange={(id) => setSelectedId(id || null)}
          disabled={isLoading || !!initialProgrammeId}
          placeholder={isLoading ? "Loading programmes..." : "Choose a programme"}
        />

        {selected && (
          <div className="rounded-lg border p-4 space-y-2">
            <p className="font-medium">{selected.title}</p>
            <div className="flex gap-4 text-sm text-muted-foreground">
              <span>Level: {selected.level}</span>
              <span>Price: £{selected.price}</span>
              {selectedHours && (
                <span>Total live hours: {selectedHours}h</span>
              )}
            </div>
          </div>
        )}

        {selected && !hasAssignedTutors && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              This programme does not have any assigned tutors yet, so learners cannot book sessions for it right now.
            </AlertDescription>
          </Alert>
        )}

        <Button
          onClick={handleContinue}
          disabled={!selected || !selectedHours || !hasAssignedTutors}
        >
          Continue to Tutor Selection
        </Button>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Step 2 — Select Tutor
// ---------------------------------------------------------------------------

function TutorStep({
  programmeId,
  programmeName,
  lockedTutorId,
  lockedTutorName,
  onContinue,
}: {
  programmeId: string;
  programmeName: string;
  lockedTutorId: string | null;
  lockedTutorName: string | null;
  onContinue: (tutor: ProgrammeTutor) => void;
}) {
  const { data: tutors, isLoading } = useProgrammeTutors(programmeId);
  const [selectedTutorId, setSelectedTutorId] = useState<string | null>(
    lockedTutorId
  );

  // If locked, auto-continue
  useEffect(() => {
    if (lockedTutorId && tutors) {
      const locked = tutors.find((t) => t.id === lockedTutorId);
      if (locked) onContinue(locked);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedTutorId, tutors]);

  if (lockedTutorId) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardContent className="py-8 text-center">
          <Lock className="mx-auto mb-4 h-10 w-10 text-primary" />
          <p className="font-medium">
            You are assigned to {lockedTutorName || "your tutor"} for {programmeName}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Loading tutor availability...
          </p>
          <Loader2 className="mx-auto mt-4 h-5 w-5 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  function handleContinue() {
    const tutor = tutors?.find((t) => t.id === selectedTutorId);
    if (tutor) onContinue(tutor);
  }

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <User className="h-4 w-4" />
          Select Tutor
        </CardTitle>
        <CardDescription>
          Choose a tutor for <strong>{programmeName}</strong>. Once you book your first session, you&apos;ll be locked to this tutor for all remaining hours.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !tutors || tutors.length === 0 ? (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              No tutors are currently available for this programme.
            </AlertDescription>
          </Alert>
        ) : (
          <RadioGroup
            value={selectedTutorId ?? ""}
            onValueChange={setSelectedTutorId}
            className="space-y-3"
          >
            {tutors.map((tutor) => (
              <label
                key={tutor.id}
                htmlFor={`tutor-${tutor.id}`}
                className="flex cursor-pointer items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-muted/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
              >
                <RadioGroupItem value={tutor.id} id={`tutor-${tutor.id}`} />
                <div className="flex items-center gap-3">
                  {tutor.profilePhotoUrl ? (
                    <img
                      src={tutor.profilePhotoUrl}
                      alt={tutor.fullName}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  <div>
                    <p className="font-medium">{tutor.fullName}</p>
                    <p className="text-sm text-muted-foreground">{tutor.email}</p>
                  </div>
                </div>
              </label>
            ))}
          </RadioGroup>
        )}

        <Button onClick={handleContinue} disabled={!selectedTutorId}>
          Continue to Schedule
        </Button>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Step 3 — View Availability & Schedule Sessions
// ---------------------------------------------------------------------------

interface SelectedSession {
  date: string; // YYYY-MM-DD
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  hours: number;
}

// ─── Time helpers ────────────────────────────────────────────────────────────

function toMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function fromMins(mins: number): string {
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}

function fmt12(t: string): string {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

function overlaps(s1: number, e1: number, s2: number, e2: number): boolean {
  return s1 < e2 && s2 < e1;
}

// ─── Per-date availability ───────────────────────────────────────────────────

interface DateInfo {
  date: string;
  dayOfWeek: number;
  windowStart: string;
  windowEnd: string;
  availableStartTimes: string[]; // hourly start times that have at least 1h free
}

// ─── Schedule Step ───────────────────────────────────────────────────────────

function ScheduleStep({
  tutorId,
  tutorName,
  programmeName,
  totalHours,
  hoursAlreadyBooked,
  sessionTimePeriod,
  pricePerHour,
  isAlreadyEnrolled,
  onContinue,
}: {
  tutorId: string;
  tutorName: string;
  programmeName: string;
  totalHours: number;
  hoursAlreadyBooked: number;
  sessionTimePeriod: number;
  pricePerHour: number;
  isAlreadyEnrolled: boolean;
  onContinue: (sessions: SelectedSession[], notes: string) => void;
}) {
  const { data: availabilities, isLoading: loadingAvail } = useTutorAvailability(tutorId);
  const { data: bookedSlots, isLoading: loadingBooked } = useTutorBookedSlots(tutorId);

  const hoursRemaining = Math.max(0, sessionTimePeriod - hoursAlreadyBooked);
  const [selectedSessions, setSelectedSessions] = useState<SelectedSession[]>([]);
  const [notes, setNotes] = useState("");

  // Per-date slot picker state
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [pendingStart, setPendingStart] = useState<string | null>(null);
  const [pendingHours, setPendingHours] = useState<number | null>(null);

  const totalSelectedHours = selectedSessions.reduce((sum, s) => sum + s.hours, 0);

  // Build date availabilities with proper partial-overlap blocking
  const dateInfos = useMemo<DateInfo[]>(() => {
    if (!availabilities) return [];
    const map = new Map<string, DateInfo>();
    const now = new Date();

    for (let i = 1; i <= 28; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      d.setHours(0, 0, 0, 0);
      const dayOfWeek = d.getDay();
      const dateStr = d.toISOString().split("T")[0];

      for (const avail of availabilities) {
        // Check if this availability covers the current date
        const availCoversDate =
          avail.type === "SPECIFIC_DATE"
            ? avail.specificDate === dateStr
            : avail.daysOfWeek.includes(dayOfWeek) &&
              (!avail.repeatUntil || dateStr <= avail.repeatUntil) &&
              !avail.excludedDates.includes(dateStr);
        if (!availCoversDate || !avail.isActive) continue;

        const windowStartMins = toMins(avail.startTime);
        const windowEndMins = toMins(avail.endTime);

        // Build blocked ranges from existing bookings + already selected sessions
        const blocked: Array<{ s: number; e: number }> = [];
        for (const b of bookedSlots ?? []) {
          const bd = b.preferredDate.split("T")[0];
          if (bd !== dateStr) continue;
          const bs = toMins(b.preferredTime);
          const be = bs + Math.round((b.hoursBooked ?? 1) * 60);
          blocked.push({ s: bs, e: be });
        }
        for (const sel of selectedSessions) {
          if (sel.date !== dateStr) continue;
          blocked.push({ s: toMins(sel.startTime), e: toMins(sel.endTime) });
        }

        // Generate hourly start times that have ≥1h of contiguous free time
        const availableStartTimes: string[] = [];
        for (let mins = windowStartMins; mins < windowEndMins - 59; mins += 60) {
          const t = fromMins(mins);
          const dt = new Date(`${dateStr}T${t}:00`);
          if (dt <= now) continue;
          // Check if this 1h slot is blocked
          if (blocked.some((b) => overlaps(mins, mins + 60, b.s, b.e))) continue;
          availableStartTimes.push(t);
        }

        if (availableStartTimes.length === 0) continue;

        if (!map.has(dateStr)) {
          map.set(dateStr, {
            date: dateStr,
            dayOfWeek,
            windowStart: avail.startTime,
            windowEnd: avail.endTime,
            availableStartTimes,
          });
        } else {
          const ex = map.get(dateStr)!;
          for (const t of availableStartTimes) {
            if (!ex.availableStartTimes.includes(t)) ex.availableStartTimes.push(t);
          }
          ex.availableStartTimes.sort();
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [availabilities, bookedSlots, selectedSessions]);

  // Compute max contiguous hours for a given date + start time
  function maxContiguousHours(info: DateInfo, startTime: string): number {
    const startMins = toMins(startTime);
    const windowEndMins = toMins(info.windowEnd);
    let endMins = windowEndMins;

    const blocked: Array<{ s: number; e: number }> = [];
    for (const b of bookedSlots ?? []) {
      const bd = b.preferredDate.split("T")[0];
      if (bd !== info.date) continue;
      blocked.push({ s: toMins(b.preferredTime), e: toMins(b.preferredTime) + Math.round((b.hoursBooked ?? 1) * 60) });
    }
    for (const sel of selectedSessions) {
      if (sel.date !== info.date) continue;
      blocked.push({ s: toMins(sel.startTime), e: toMins(sel.endTime) });
    }

    for (const b of blocked) {
      if (b.s > startMins && b.s < endMins) endMins = b.s;
    }
    return Math.floor((endMins - startMins) / 60);
  }

  function addSession() {
    if (!expandedDate || !pendingStart || !pendingHours) return;
    const info = dateInfos.find((d) => d.date === expandedDate)!;
    const endMins = toMins(pendingStart) + pendingHours * 60;

    if (totalSelectedHours + pendingHours > hoursRemaining + 0.01) {
      toast.error(`Adding this session would exceed your remaining ${hoursRemaining} hours`);
      return;
    }

    setSelectedSessions((prev) => [
      ...prev,
      {
        date: expandedDate,
        dayOfWeek: info.dayOfWeek,
        startTime: pendingStart,
        endTime: fromMins(endMins),
        hours: pendingHours,
      },
    ]);
    setPendingStart(null);
    setPendingHours(null);
    setExpandedDate(null);
  }

  function removeSession(index: number) {
    setSelectedSessions((prev) => prev.filter((_, i) => i !== index));
  }

  function handleContinue() {
    if (selectedSessions.length === 0) return;
    onContinue(selectedSessions, notes);
  }

  const isLoading = loadingAvail || loadingBooked;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Progress indicator */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center justify-between text-sm">
            <span>
              {programmeName} — {tutorName}
            </span>
            <span className="font-medium">
              {hoursAlreadyBooked} / {sessionTimePeriod} hours booked
            </span>
          </div>
          <Progress
            value={(hoursAlreadyBooked / sessionTimePeriod) * 100}
            className="mt-2"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {hoursRemaining} hours remaining to book
          </p>
        </CardContent>
      </Card>

      {/* Available slots — date cards with start time + duration pickers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="h-4 w-4" />
            Available Slots
          </CardTitle>
          <CardDescription>
            Select from {tutorName}&apos;s available times over the next 4 weeks.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : dateInfos.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No available slots in the next 4 weeks.
            </p>
          ) : (
            <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
              {dateInfos.map((info) => {
                const isExpanded = expandedDate === info.date;
                const alreadySelectedHere = selectedSessions.some((s) => s.date === info.date);

                return (
                  <div key={info.date} className={`rounded-lg border transition-all ${alreadySelectedHere ? "border-primary/40 bg-primary/5" : "border-border"}`}>
                    {/* Date header */}
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedDate(isExpanded ? null : info.date);
                        setPendingStart(null);
                        setPendingHours(null);
                      }}
                      className="flex w-full items-center justify-between px-4 py-3 text-left disabled:opacity-50"
                    >
                      <div className="flex items-center gap-3">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <span className="text-sm font-medium">
                            {DAY_NAMES[info.dayOfWeek]}, {info.date}
                          </span>
                          <span className="ml-2 text-xs text-muted-foreground">
                            {fmt12(info.windowStart)} – {fmt12(info.windowEnd)} · {info.availableStartTimes.length} start time{info.availableStartTimes.length !== 1 ? "s" : ""} free
                          </span>
                        </div>
                      </div>
                      {isExpanded && <span className="text-xs text-primary font-medium">▲ close</span>}
                    </button>

                    {/* Inline slot picker */}
                    {isExpanded && (
                      <div className="border-t px-4 pb-4 pt-3 space-y-4">
                        {/* Start time */}
                        <div>
                          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Start time</p>
                          <div className="flex flex-wrap gap-2">
                            {info.availableStartTimes.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => { setPendingStart(t); setPendingHours(null); }}
                                className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-all ${pendingStart === t ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary hover:bg-primary/5"}`}
                              >
                                {fmt12(t)}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Duration */}
                        {pendingStart && (
                          <div>
                            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Duration</p>
                            <div className="flex flex-wrap gap-2">
                              {Array.from(
                                { length: Math.min(maxContiguousHours(info, pendingStart), Math.floor(hoursRemaining - totalSelectedHours)) },
                                (_, i) => i + 1
                              ).map((h) => (
                                <button
                                  key={h}
                                  type="button"
                                  onClick={() => setPendingHours(h)}
                                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-all ${pendingHours === h ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary hover:bg-primary/5"}`}
                                >
                                  {h}h
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {pendingStart && pendingHours && (
                          <Button size="sm" onClick={addSession}>
                            <Plus className="mr-1 h-3 w-3" />
                            Add {pendingHours}h from {fmt12(pendingStart)}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Selected sessions */}
      {selectedSessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Selected Sessions ({selectedSessions.length})
            </CardTitle>
            <CardDescription>
              Total: {totalSelectedHours} hours — £
              {(totalSelectedHours * pricePerHour).toFixed(2)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {selectedSessions.map((session, index) => (
              <div
                key={index}
                className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <div>
                    <span className="text-sm font-medium">
                      {DAY_NAMES[session.dayOfWeek]}, {session.date}
                    </span>
                    <span className="ml-2 text-sm text-muted-foreground">
                      {session.startTime} – {session.endTime} ({session.hours}h)
                    </span>
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => removeSession(index)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notes (Optional)</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Any specific areas or topics you'd like to focus on..."
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </CardContent>
      </Card>

      <Button
        onClick={handleContinue}
        disabled={selectedSessions.length === 0}
        className="w-full sm:w-auto"
      >
        {isAlreadyEnrolled
          ? `Confirm ${totalSelectedHours}h — No Payment Needed`
          : `Continue to Payment — £${(totalSelectedHours * pricePerHour).toFixed(2)}`}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4a — Direct Confirm (returning learner, already paid)
// ---------------------------------------------------------------------------

function DirectConfirmStep({
  programmeId,
  tutorId,
  sessions,
  notes,
  programmeName,
  hoursAlreadyBooked,
  sessionTimePeriod,
  onSuccess,
}: {
  programmeId: string;
  tutorId: string;
  sessions: SelectedSession[];
  notes: string;
  programmeName: string;
  hoursAlreadyBooked: number;
  sessionTimePeriod: number;
  onSuccess: () => void;
}) {
  const createBooking = useCreateBooking();
  const totalHours = sessions.reduce((sum, s) => sum + s.hours, 0);

  function handleConfirm() {
    createBooking.mutate(
      {
        programmeId,
        tutorId,
        sessions: sessions.map((s) => ({
          date: s.date,
          startTime: s.startTime,
          endTime: s.endTime,
          hours: s.hours,
        })),
        bookingType: "SINGLE_SESSION",
        paymentId: null,
        notes: notes || null,
      },
      { onSuccess }
    );
  }

  const newHoursBooked = hoursAlreadyBooked + totalHours;
  const newHoursRemaining = Math.max(0, sessionTimePeriod - newHoursBooked);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Confirm Sessions</CardTitle>
          <CardDescription>
            You have already paid for <strong>{programmeName}</strong>. No additional payment is required.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sessions.map((s, i) => (
            <div key={i} className="flex justify-between text-sm rounded-lg border px-4 py-3">
              <span className="font-medium">
                {DAY_NAMES[s.dayOfWeek]}, {s.date}
              </span>
              <span className="text-muted-foreground">
                {fmt12(s.startTime)} – {fmt12(s.endTime)} ({s.hours}h)
              </span>
            </div>
          ))}
          <div className="flex justify-between border-t pt-3 text-sm">
            <span className="text-muted-foreground">Hours being scheduled</span>
            <span className="font-medium">{totalHours}h</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Hours remaining after this booking</span>
            <span className="font-medium">{newHoursRemaining}h</span>
          </div>
        </CardContent>
      </Card>

      {createBooking.isError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{createBooking.error.message}</AlertDescription>
        </Alert>
      )}

      <Button onClick={handleConfirm} disabled={createBooking.isPending} className="w-full sm:w-auto">
        {createBooking.isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Confirming...
          </>
        ) : (
          "Confirm Sessions"
        )}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4b — Payment & Confirmation (first-time booking)
// ---------------------------------------------------------------------------

function PaymentStep({
  programmeId,
  programmeName,
  tutorId,
  amount,
  sessions,
  bookingType,
  notes,
  onSuccess,
}: {
  programmeId: string;
  programmeName: string;
  tutorId: string;
  amount: number;
  sessions: SelectedSession[];
  bookingType: "ALL_AT_ONCE" | "SINGLE_SESSION";
  notes: string;
  onSuccess: () => void;
}) {
  const createBooking = useCreateBooking();
  const { data: bankDetails, isLoading: bankLoading } = useBankDetails();
  const createPayment = useCreatePayment();
  const createCheckout = useCreateCheckoutSession();
  const hasCreatedRef = useRef(false);

  const totalHours = sessions.reduce((sum, s) => sum + s.hours, 0);

  // For gateway mode, redirect to Stripe and then create booking on return
  useEffect(() => {
    if (!isGatewayMode) return;
    if (hasCreatedRef.current) return;
    hasCreatedRef.current = true;

    // For gateway mode: redirect to Stripe. The booking intent is sent with the
    // checkout request, stored on the payment, and created by the Stripe webhook
    // once payment is approved — independent of this tab.
    // Amount & currency are derived server-side from the programme (PROGRAMME_FULL).
    createCheckout.mutate(
      {
        programmeId,
        pricing: { kind: "PROGRAMME_FULL" },
        booking: {
          kind: "TUTOR_BOOKING",
          payload: {
            programmeId,
            tutorId,
            sessions: sessions.map((s) => ({
              date: s.date,
              startTime: s.startTime,
              endTime: s.endTime,
              hours: s.hours,
            })),
            bookingType,
            notes: notes || null,
          },
        },
      },
      {
        onSuccess: (data) => {
          window.location.href = data.checkoutUrl;
        },
        onError: (err) => {
          toast.error(err.message);
          hasCreatedRef.current = false;
        },
      }
    );
    return () => {
      hasCreatedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // For manual mode: create payment, then after proof upload, create booking
  useEffect(() => {
    if (isGatewayMode) return;
    if (hasCreatedRef.current) return;
    hasCreatedRef.current = true;

    createPayment.mutate(
      { programmeId, amount },
      {
        onError: (err) => {
          toast.error(err.message);
          hasCreatedRef.current = false;
        },
      }
    );
    return () => {
      hasCreatedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handlePaymentReady(paymentId: string) {
    // Create the booking with the payment
    createBooking.mutate(
      {
        programmeId,
        tutorId,
        sessions: sessions.map((s) => ({
          date: s.date,
          startTime: s.startTime,
          endTime: s.endTime,
          hours: s.hours,
        })),
        bookingType,
        paymentId,
        notes: notes || null,
      },
      { onSuccess }
    );
  }

  // Gateway mode: show loading/redirect
  if (isGatewayMode) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        {createCheckout.isPending && (
          <Card>
            <CardContent className="py-12 text-center">
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
              <p className="mt-4 font-medium">
                Redirecting to secure checkout...
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                You&apos;ll be redirected to Stripe to complete your £{amount.toFixed(2)} payment.
              </p>
            </CardContent>
          </Card>
        )}
        {createCheckout.isError && (
          <Card>
            <CardContent className="py-8 text-center">
              <AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
              <p className="text-destructive">{createCheckout.error.message}</p>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  // Manual mode: show bank details + proof upload
  const payment = createPayment.data;
  const isPreparing =
    createPayment.isPending || (!payment && !createPayment.isError);

  if (bankLoading || isPreparing) {
    return (
      <div className="mx-auto max-w-2xl">
        <LoadingSpinner />
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardContent className="py-8 text-center">
            <AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
            <p className="text-destructive">Failed to create payment record.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Booking Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Programme</span>
            <span className="font-medium">{programmeName}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Sessions</span>
            <span className="font-medium">{sessions.length}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Hours</span>
            <span className="font-medium">{totalHours}h</span>
          </div>
          <div className="flex justify-between border-t pt-3">
            <span className="font-medium">Amount Due</span>
            <span className="text-lg font-bold">£{amount.toFixed(2)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Bank details */}
      {bankDetails && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Payment Instructions
            </CardTitle>
            <CardDescription>
              Transfer £{amount.toFixed(2)} using the bank details below, then upload
              your receipt.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">Bank Name</p>
                <p className="font-medium">{bankDetails.bankName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Account Name</p>
                <p className="font-medium">{bankDetails.accountName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Account Number</p>
                <p className="font-medium">{bankDetails.accountNumber}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Sort Code</p>
                <p className="font-medium">{bankDetails.sortCode}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <PaymentProofUpload
        paymentId={payment.id}
        currentStatus={payment.status}
        rejectionReason={payment.rejectionReason}
        currentProofUrl={payment.proofUrl}
        programmeName={programmeName}
        onUploadSuccess={() => handlePaymentReady(payment.id)}
      />

      {payment.status === "SUBMITTED" && (
        <Button
          onClick={() => handlePaymentReady(payment.id)}
          disabled={createBooking.isPending}
          className="w-full"
        >
          {createBooking.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Confirming booking...
            </>
          ) : (
            "Confirm Booking"
          )}
        </Button>
      )}

      {createBooking.isError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{createBooking.error.message}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

type Step = "programme" | "tutor" | "schedule" | "payment" | "confirm";

function BookingContent() {
  const { session, status, isAuthorized, roleDashboard } = useRequireAuth(["learner"]);
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlProgrammeId = searchParams.get("programmeId");
  const urlEnrollmentId = searchParams.get("enrollmentId");

  const { data: enrollments } = useMyEnrollments();

  const [step, setStep] = useState<Step>(urlProgrammeId ? "programme" : "programme");
  const [programme, setProgramme] = useState<{
    id: string;
    title: string;
    price: number;
    sessionTimePeriod: number;
    liveHourlyRate: number | null;
  } | null>(null);
  const [selectedTutor, setSelectedTutor] = useState<ProgrammeTutor | null>(null);
  const [selectedSessions, setSelectedSessions] = useState<SelectedSession[]>([]);
  const [notes, setNotes] = useState("");

  // Find existing enrollment if continuing booking
  const existingEnrollment = useMemo(() => {
    if (!enrollments || !programme) return null;
    return enrollments.find((e) => e.programmeId === programme.id) ?? null;
  }, [enrollments, programme]);

  // Learner has already paid (has existing sessions booked) — skip payment on subsequent bookings
  const isAlreadyEnrolled = !!(existingEnrollment && existingEnrollment.hoursBooked > 0);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
    if (status === "authenticated" && !isAuthorized) router.replace(roleDashboard);
  }, [status, isAuthorized, router]);

  if (status === "loading" || !session || !isAuthorized) return <LoadingSpinner />;

  function handleProgrammeSelected(prog: {
    id: string;
    title: string;
    price: number;
    sessionTimePeriod: number;
    liveHourlyRate: number | null;
  }) {
    setProgramme(prog);
    setStep("tutor");
  }

  function handleTutorSelected(tutor: ProgrammeTutor) {
    setSelectedTutor(tutor);
    setStep("schedule");
  }

  function handleScheduleComplete(sessions: SelectedSession[], notesText: string) {
    setSelectedSessions(sessions);
    setNotes(notesText);
    // If already enrolled (already paid), skip payment step
    if (isAlreadyEnrolled) {
      setStep("confirm");
    } else {
      setStep("payment");
    }
  }

  function handleBookingSuccess() {
    router.push("/dashboard");
  }

  const stepNumber: Record<Step, number> = {
    programme: 1,
    tutor: 2,
    schedule: 3,
    payment: 4,
    confirm: 4,
  };

  const pricePerHour = programme
    ? (programme.liveHourlyRate ?? programme.price / (programme.sessionTimePeriod || 1))
    : 0;
  // One-time payment: hourly rate × total duration (or fall back to programme.price)
  const amount = programme
    ? (programme.liveHourlyRate != null
        ? programme.liveHourlyRate * programme.sessionTimePeriod
        : programme.price)
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title="Book Sessions"
        description="Select a programme, choose your tutor, and schedule your sessions."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Book Sessions" },
        ]}
      />

      <div className="mt-6 mb-8 flex items-center justify-between">
        <StepIndicator currentStep={stepNumber[step]} totalSteps={4} />
        {step !== "programme" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (step === "tutor") setStep("programme");
              else if (step === "schedule") setStep("tutor");
              else if (step === "payment" || step === "confirm") setStep("schedule");
            }}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back
          </Button>
        )}
      </div>

      {step === "programme" && (
        <ProgrammeStep
          initialProgrammeId={urlProgrammeId}
          onContinue={handleProgrammeSelected}
        />
      )}

      {step === "tutor" && programme && (
        <TutorStep
          programmeId={programme.id}
          programmeName={programme.title}
          lockedTutorId={existingEnrollment?.bookedTutorId ?? null}
          lockedTutorName={existingEnrollment?.bookedTutor?.fullName ?? null}
          onContinue={handleTutorSelected}
        />
      )}

      {step === "schedule" && programme && selectedTutor && (
        <ScheduleStep
          tutorId={selectedTutor.id}
          tutorName={selectedTutor.fullName}
          programmeName={programme.title}
          totalHours={programme.sessionTimePeriod}
          hoursAlreadyBooked={existingEnrollment?.hoursBooked ?? 0}
          sessionTimePeriod={programme.sessionTimePeriod}
          pricePerHour={pricePerHour}
          isAlreadyEnrolled={isAlreadyEnrolled}
          onContinue={handleScheduleComplete}
        />
      )}

      {step === "confirm" && programme && selectedTutor && (
        <DirectConfirmStep
          programmeId={programme.id}
          tutorId={selectedTutor.id}
          sessions={selectedSessions}
          notes={notes}
          programmeName={programme.title}
          hoursAlreadyBooked={existingEnrollment?.hoursBooked ?? 0}
          sessionTimePeriod={programme.sessionTimePeriod}
          onSuccess={handleBookingSuccess}
        />
      )}

      {step === "payment" && programme && selectedTutor && (
        <PaymentStep
          programmeId={programme.id}
          programmeName={programme.title}
          tutorId={selectedTutor.id}
          amount={amount}
          sessions={selectedSessions}
          bookingType="ALL_AT_ONCE"
          notes={notes}
          onSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
}

export default function BookSessionPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <BookingContent />
    </Suspense>
  );
}
