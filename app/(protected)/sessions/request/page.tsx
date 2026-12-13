"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Building2, CalendarDays, CheckCircle2, Clock, Info, Loader2, Lock, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { useRequireAuth } from "@/providers/AuthProvider";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { PageHeader } from "@/components/shared/PageHeader";
import { CountdownTimer } from "@/components/sessions/CountdownTimer";
import { SlotCalendar } from "@/components/sessions/SlotCalendar";
import {
  TutorAvailabilityCalendar,
  type AvailabilitySlot,
} from "@/components/sessions/TutorAvailabilityCalendar";
import { PaymentProofUpload } from "@/components/payments/PaymentProofUpload";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ProgrammeCombobox } from "@/components/shared/ProgrammeCombobox";
import {
  useBankDetails,
  useCreatePayment,
  useCreateCheckoutSession,
  useCountryPrices,
  useGeoCountry,
} from "@/hooks/api/use-payments";
import { useProgrammes } from "@/hooks/api/use-programmes";
import { useMyLiveSessionEnrollment, useMyGroupSessionEnrollment, enrollmentKeys } from "@/hooks/api/use-enrollments";
import {
  type SlotData,
  useTemporaryBookSlot,
  useReleaseTemporaryBooking,
  useHoldTutorAvailability,
  useReleaseTutorAvailabilityHold,
} from "@/hooks/api/use-session-slots";
import { useSessionRequest } from "@/hooks/api/use-sessions";
import { TutorPicker } from "@/components/sessions/TutorPicker";
import { useSessionPaymentStore } from "@/stores/session-payment.store";
import {
  formatSessionDateLong,
  formatSessionTime,
  getSystemTimezone,
} from "@/lib/utils/tz";
import { getGeneralSessionLKFee } from "@/lib/constants/payment";
import { TEMP_HOLD_DURATION_MINUTES } from "@/lib/constants/scheduling";

const systemTz = getSystemTimezone();

// Unified slot type covering both admin-created slots and tutor availability slots
interface BookingSlot {
  id?: string | null;       // Only present for admin-created slots
  date: string;             // "YYYY-MM-DD" or ISO string
  startTime: string;        // "HH:mm"
  endTime: string;          // "HH:mm"
  sessionType?: "ONE_ON_ONE" | "GROUP"; // Only present for admin slots
  hoursBooked?: number;     // For tutor-availability path
}

// ---------------------------------------------------------------------------
// Step indicator
// ---------------------------------------------------------------------------

function StepIndicator({
  currentStep,
  totalSteps,
  summaries = [],
  onStepClick,
}: {
  currentStep: number;
  totalSteps: number;
  summaries?: (string | null)[];
  onStepClick?: (step: number) => void;
}) {
  const labels = ["Session Type", "Pick a Slot", "Payment", "Confirm"];
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: totalSteps }, (_, i) => {
        const step = i + 1;
        const done = step < currentStep;
        const active = step === currentStep;
        const clickable = done && !!onStepClick;
        const summary = summaries[i] ?? null;
        return (
          <div key={step} className="flex items-center gap-2">
            <button
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onStepClick(step)}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-opacity ${done
                  ? "bg-primary text-primary-foreground"
                  : active
                    ? "border-2 border-primary text-primary"
                    : "border border-muted-foreground/40 text-muted-foreground"
                } ${clickable ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
            >
              {done ? <CheckCircle2 className="h-4 w-4" /> : step}
            </button>
            <div className="hidden sm:flex sm:flex-col">
              <span className={`text-sm leading-tight ${active ? "font-medium text-foreground" : done ? "text-muted-foreground" : "text-muted-foreground/60"}`}>
                {labels[i]}
              </span>
              {done && summary && (
                <span className="text-xs text-muted-foreground leading-tight truncate max-w-[120px]">
                  {summary}
                </span>
              )}
            </div>
            {step < totalSteps && (
              <div className="mx-1 h-px w-4 bg-border sm:w-8" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 1 — Session type, programme, meeting format
// ---------------------------------------------------------------------------

function CategoryStep({
  initialProgrammeId,
  initialCategory,
  initialSessionType,
  generalOnly = false,
  sessionRatesLoading = false,
  sessionRatesReady = true,
  onContinue,
}: {
  initialProgrammeId?: string | null;
  initialCategory?: "GENERAL" | "PROGRAM";
  initialSessionType?: "ONE_ON_ONE" | "GROUP";
  generalOnly?: boolean;
  sessionRatesLoading?: boolean;
  sessionRatesReady?: boolean;
  onContinue: (opts: {
    category: "GENERAL" | "PROGRAM";
    sessionType: "ONE_ON_ONE" | "GROUP";
    programmeId: string | null;
    programmeName: string | null;
    preferredTutorId: string | null;
    liveHourlyRate: number | null;
    sessionTimePeriod: number | null;
    enrollmentHoursRemaining: number | null;
    groupLivePrice: number | null;
    groupLiveHourlyRate: number | null;
    groupLiveDurationHours: number | null;
    maxGroupParticipants: number | null;
  }) => void;
}) {
  const [category, setCategory] = useState<"GENERAL" | "PROGRAM">(
    initialCategory ?? (initialProgrammeId ? "PROGRAM" : "GENERAL")
  );
  const [selectedProgrammeId, setSelectedProgrammeId] = useState<string | null>(
    initialProgrammeId ?? null
  );
  const [sessionType, setSessionType] = useState<"ONE_ON_ONE" | "GROUP">(initialSessionType ?? "ONE_ON_ONE");
  const [preferredTutorId, setPreferredTutorId] = useState<string | null>(null);

  const { data: programmes, isLoading: loadingProgrammes } = useProgrammes();
  const bookableProgrammes = programmes?.filter((p) =>
    p.assignedTutorCount > 0 &&
    (sessionType === 'GROUP'
      ? (p.deliveryPricing?.['group-live-rate'] ?? 0) > 0
      : (p.liveHourlyRate ?? 0) > 0)
  );
  const selectedProgramme = programmes?.find((p) => p.id === selectedProgrammeId);
  const selectedProgrammeHasAssignedTutors = (selectedProgramme?.assignedTutorCount ?? 0) > 0;

  // Separate enrollment hooks for each session type
  const { data: liveEnrollment } = useMyLiveSessionEnrollment(
    category === "PROGRAM" ? selectedProgrammeId : null
  );
  const { data: groupEnrollment } = useMyGroupSessionEnrollment(
    category === "PROGRAM" ? selectedProgrammeId : null
  );

  const activeEnrollment = sessionType === "GROUP" ? groupEnrollment : liveEnrollment;
  const lockedTutorId = activeEnrollment?.bookedTutorId ?? null;
  const lockedTutorName = activeEnrollment?.bookedTutor?.fullName ?? null;

  // Course sessions require a tutor choice up front (unless the learner is already
  // locked to a tutor via an existing enrollment). Consultations don't.
  const needsTutorSelection =
    category === "PROGRAM" &&
    !!selectedProgrammeId &&
    selectedProgrammeHasAssignedTutors &&
    !lockedTutorId &&
    !preferredTutorId;

  // Block the opposite session type if user already has an enrollment for this programme
  const isGroupBlocked = category === "PROGRAM" && !!selectedProgrammeId && !!liveEnrollment;
  const isOneOnOneBlocked = category === "PROGRAM" && !!selectedProgrammeId && !!groupEnrollment;

  // Auto-correct sessionType if it's currently blocked (e.g. when switching programmes)
  useEffect(() => {
    if (isGroupBlocked && sessionType === "GROUP") setSessionType("ONE_ON_ONE");
    if (isOneOnOneBlocked && sessionType === "ONE_ON_ONE") setSessionType("GROUP");
  }, [isGroupBlocked, isOneOnOneBlocked]);

  function handleContinue() {
    if (category === "PROGRAM" && !selectedProgrammeId) return;
    if (category === "PROGRAM" && !selectedProgrammeHasAssignedTutors) return;
    if (needsTutorSelection) return;
    const effectiveTutorId = lockedTutorId ?? (category === "PROGRAM" ? preferredTutorId : null);
    const isOneOnOne = sessionType === "ONE_ON_ONE";
    const pricing = (selectedProgramme?.deliveryPricing as Record<string, number> | undefined) ?? {};
    onContinue({
      category,
      sessionType,
      programmeId: category === "PROGRAM" ? selectedProgrammeId : null,
      programmeName: selectedProgramme?.title ?? null,
      preferredTutorId: effectiveTutorId,
      liveHourlyRate: selectedProgramme?.liveHourlyRate ?? null,
      // sessionTimePeriod is the admin-set programme session duration, used as the
      // maxHours cap for the duration picker in SlotStep. Group sessions follow the
      // same pattern as 1-on-1 — capped by the group's configured session duration.
      sessionTimePeriod: isOneOnOne
        ? (selectedProgramme?.liveSessionDurationHours ?? selectedProgramme?.sessionTimePeriod ?? null)
        : (pricing['group-live-hours'] ?? null),
      enrollmentHoursRemaining: activeEnrollment && activeEnrollment.hoursRemaining > 0
        ? activeEnrollment.hoursRemaining
        : null,
      groupLivePrice: pricing['group-live'] ?? null,
      groupLiveHourlyRate: pricing['group-live-rate'] ?? null,
      groupLiveDurationHours: pricing['group-live-hours'] ?? null,
      maxGroupParticipants: (selectedProgramme as any)?.maxGroupParticipants ?? null,
    });
  }

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle className="text-base">Set up your session</CardTitle>
        <CardDescription>
          Choose the session type, meeting format, and course if applicable.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Session category */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Session Category</Label>
          <RadioGroup
            value={category}
            onValueChange={(v) => {
              if (initialProgrammeId) return;
              setCategory(v as "GENERAL" | "PROGRAM");
              if (v === "GENERAL") setSelectedProgrammeId(null);
            }}
            className="flex gap-6"
          >
            {!initialProgrammeId && (
              <label htmlFor="cat-general" className="flex cursor-pointer items-center gap-2">
                <RadioGroupItem value="GENERAL" id="cat-general" />
                <span className="text-sm font-medium">Consultation Session</span>
              </label>
            )}
            {!generalOnly && (
              <label htmlFor="cat-program" className="flex cursor-pointer items-center gap-2">
                <RadioGroupItem value="PROGRAM" id="cat-program" />
                <span className="text-sm font-medium">Course Session</span>
              </label>
            )}
          </RadioGroup>
        </div>

        {/* Course selector */}
        {category === "PROGRAM" && (
          <div className="space-y-2">
            <Label htmlFor="programme-select">Select Course</Label>
            <ProgrammeCombobox
              programmes={bookableProgrammes}
              value={selectedProgrammeId}
              onValueChange={(val) => setSelectedProgrammeId(val || null)}
              disabled={loadingProgrammes || !!initialProgrammeId}
              placeholder={loadingProgrammes ? "Loading courses..." : "Choose a course"}
            />
          </div>
        )}

        {/* Enrollment progress — shown when learner has existing hours for the selected session type */}
        {category === "PROGRAM" && selectedProgrammeId && activeEnrollment && (
          activeEnrollment.hoursRemaining <= 0 ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                You have used all <span className="font-semibold">{activeEnrollment.totalHours}h</span> for this course.
                No further sessions can be booked. Please contact us if you need to extend.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 space-y-1">
              <p className="text-sm font-medium text-foreground">Continuing your booking</p>
              <p className="text-sm text-muted-foreground">
                {activeEnrollment.hoursBooked}h of {activeEnrollment.totalHours}h booked —{" "}
                <span className="font-medium text-foreground">
                  {activeEnrollment.hoursRemaining}h remaining
                </span>
              </p>
              {lockedTutorName && (
                <p className="text-sm text-muted-foreground">
                  Tutor: <span className="font-medium text-foreground">{lockedTutorName}</span> (locked)
                </p>
              )}
            </div>
          )
        )}

        {category === "PROGRAM" && selectedProgrammeId && !selectedProgrammeHasAssignedTutors && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              This course does not have any assigned tutors yet, so learners cannot book sessions for it right now.
            </AlertDescription>
          </Alert>
        )}

        {/* Conflict: already enrolled in the other session type for this course */}
        {category === "PROGRAM" && selectedProgrammeId && (isGroupBlocked || isOneOnOneBlocked) && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You are already enrolled in a{" "}
              <span className="font-semibold">{isGroupBlocked ? "1-on-1" : "group"}</span> session
              for this course. You cannot also enrol in a{" "}
              <span className="font-semibold">{isGroupBlocked ? "group" : "1-on-1"}</span> session
              for the same course.
            </AlertDescription>
          </Alert>
        )}

        {/* Tutor picker — shown when a course is selected and no locked tutor yet */}
        {category === "PROGRAM" && selectedProgrammeId && !lockedTutorId && selectedProgrammeHasAssignedTutors && (
          <div className="space-y-2">
            <Label className="text-sm font-medium">Preferred Tutor</Label>
            <TutorPicker
              programmeId={selectedProgrammeId}
              selectedTutorId={preferredTutorId}
              onSelect={setPreferredTutorId}
            />
          </div>
        )}

        {/* Meeting format */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Meeting Format</Label>
          <RadioGroup
            value={sessionType}
            onValueChange={(v) => setSessionType(v as "ONE_ON_ONE" | "GROUP")}
            className="flex gap-6"
          >
            <label
              htmlFor="type-one-on-one"
              className={`flex items-center gap-2 ${isOneOnOneBlocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
            >
              <RadioGroupItem value="ONE_ON_ONE" id="type-one-on-one" disabled={isOneOnOneBlocked} />
              <span className="text-sm font-medium">1-on-1 Session</span>
            </label>
            <label
              htmlFor="type-group"
              className={`flex items-center gap-2 ${isGroupBlocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
            >
              <RadioGroupItem value="GROUP" id="type-group" disabled={isGroupBlocked} />
              <span className="text-sm font-medium">Group Session</span>
            </label>
          </RadioGroup>
        </div>

        <Button
          onClick={handleContinue}
          disabled={
            sessionRatesLoading ||
            (!sessionRatesReady && category === "GENERAL") ||
            (category === "PROGRAM" && !selectedProgrammeId) ||
            (category === "PROGRAM" && !!selectedProgrammeId && !selectedProgrammeHasAssignedTutors) ||
            (category === "PROGRAM" && !!activeEnrollment && activeEnrollment.hoursRemaining <= 0) ||
            needsTutorSelection ||
            (sessionType === "ONE_ON_ONE" && isOneOnOneBlocked) ||
            (sessionType === "GROUP" && isGroupBlocked)
          }
        >
          {sessionRatesLoading
            ? "Loading session rates..."
            : !sessionRatesReady && category === "GENERAL"
              ? "Consultation rates unavailable"
              : category === "PROGRAM" && !!selectedProgrammeId && !selectedProgrammeHasAssignedTutors
                ? "No tutors assigned to this course"
                : needsTutorSelection
                  ? "Please select a tutor"
                  : category === "PROGRAM" && activeEnrollment && activeEnrollment.hoursRemaining > 0
                    ? "Book Remaining Hours"
                    : "Continue to Slot Selection"}
        </Button>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Step 2 — Pick a slot
//   • PROGRAM + tutor selected → show TutorAvailabilityCalendar (no temp-booking)
//   • GENERAL or no tutor     → show admin SlotCalendar (temp-booking)
// ---------------------------------------------------------------------------

function SlotStep({
  sessionType,
  category,
  preferredTutorId,
  maxHours,
  liveHourlyRate,
  feePerHour,
  groupLiveDurationHours,
  generalSessionLKFee,
  programmeId,
  isAlreadyEnrolled = false,
  onSlotSelected,
}: {
  sessionType: "ONE_ON_ONE" | "GROUP";
  category: "GENERAL" | "PROGRAM";
  preferredTutorId: string | null;
  maxHours?: number;
  liveHourlyRate?: number | null;
  feePerHour: number;
  groupLiveDurationHours?: number | null;
  generalSessionLKFee: number | null;
  programmeId?: string | null;
  isAlreadyEnrolled?: boolean;
  onSlotSelected: (slot: BookingSlot, expiresAt: string, computedAmount?: number) => void;
}) {
  const { data: detectedCountry } = useGeoCountry();
  const isLK = detectedCountry === "LK";
  const { data: countryPrices } = useCountryPrices(isLK && programmeId ? programmeId : null, isLK ? "LK" : undefined);
  // Programme sessions: LKR hourly rate from country prices (group-live vs live); General: from DB
  const lkrHourlyRate = programmeId
    ? (countryPrices?.find((cp) => cp.deliveryType === (sessionType === "GROUP" ? "group-live" : "live"))?.price ?? null)
    : generalSessionLKFee;
  const isTutorPath = category === "PROGRAM" && !!preferredTutorId;

  // ── Tutor availability path ──
  const [selectedAvailSlot, setSelectedAvailSlot] =
    useState<AvailabilitySlot | null>(null);
  const holdAvailability = useHoldTutorAvailability();

  function handleAvailConfirm() {
    if (!selectedAvailSlot || !preferredTutorId) return;
    const computedAmount =
      sessionType === "GROUP" && liveHourlyRate && groupLiveDurationHours
        ? liveHourlyRate * groupLiveDurationHours
        : liveHourlyRate && selectedAvailSlot.hoursBooked
          ? liveHourlyRate * selectedAvailSlot.hoursBooked
          : undefined;

    holdAvailability.mutate(
      {
        tutorId: preferredTutorId,
        date: selectedAvailSlot.date,
        startTime: selectedAvailSlot.startTime,
        endTime: selectedAvailSlot.endTime,
      },
      {
        onSuccess: (data) => {
          onSlotSelected(
            {
              id: null,
              date: selectedAvailSlot.date,
              startTime: selectedAvailSlot.startTime,
              endTime: selectedAvailSlot.endTime,
              hoursBooked: selectedAvailSlot.hoursBooked,
            },
            data.expiresAt,
            computedAmount
          );
        },
        onError: (err) => {
          toast.error(err.message);
          setSelectedAvailSlot(null);
        },
      }
    );
  }

  // ── Admin slot path ──
  const [selectedAdminSlot, setSelectedAdminSlot] = useState<SlotData | null>(null);
  const tempBook = useTemporaryBookSlot();

  function slotWindowHours(slot: SlotData): number {
    const [sh, sm] = slot.startTime.split(":").map(Number);
    const [eh, em] = slot.endTime.split(":").map(Number);
    return Math.floor(((eh * 60 + em) - (sh * 60 + sm)) / 60);
  }

  // This admin-slot path is only ever reached for GENERAL (consultation) sessions —
  // PROGRAMME sessions always require a tutor and use the tutor-availability path above,
  // so they never land here. A consultation's length is always the full admin slot
  // window (fixed), for both 1-on-1 and group; the learner never picks a sub-duration.
  const fixedSlotDuration = selectedAdminSlot ? slotWindowHours(selectedAdminSlot) : null;

  function handleAdminConfirm() {
    const duration = fixedSlotDuration;
    if (!selectedAdminSlot || !duration) return;
    const [sh, sm] = selectedAdminSlot.startTime.split(":").map(Number);
    const endMins = sh * 60 + sm + duration * 60;
    const endTime = `${String(Math.floor(endMins / 60)).padStart(2, "0")}:${String(endMins % 60).padStart(2, "0")}`;
    // Region picks the rate: an LK learner pays the LKR rate (GBP is ignored), everyone
    // else the GBP rate. A configured rate of 0 → free.
    const effectiveHourlyRate = isLK && lkrHourlyRate != null ? lkrHourlyRate : feePerHour;
    const computedAmount = effectiveHourlyRate * duration;

    tempBook.mutate(selectedAdminSlot.id, {
      onSuccess: (data) => {
        onSlotSelected(
          {
            id: selectedAdminSlot.id,
            date: selectedAdminSlot.date,
            startTime: selectedAdminSlot.startTime,
            endTime,
            sessionType: selectedAdminSlot.sessionType,
            hoursBooked: duration,
          },
          data.expiresAt,
          computedAmount
        );
      },
      onError: (err) => {
        toast.error(err.message);
        setSelectedAdminSlot(null);
      },
    });
  }

  // ── Tutor availability UI ──
  if (isTutorPath) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4" />
              Tutor Availability
            </CardTitle>
            <CardDescription>
              Select an available time from your tutor&apos;s schedule.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <TutorAvailabilityCalendar
              tutorId={preferredTutorId!}
              selectedSlot={selectedAvailSlot}
              onSelectSlot={setSelectedAvailSlot}
              maxHours={maxHours}
            />

            {selectedAvailSlot && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 space-y-1">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium text-foreground">
                    {formatSessionDateLong(selectedAvailSlot.date + "T12:00:00Z", systemTz)}{" "}
                    · {formatSessionTime(selectedAvailSlot.startTime, systemTz)}–
                    {selectedAvailSlot.endTime}
                  </span>
                </div>
                {selectedAvailSlot.hoursBooked && (
                  <div className="flex items-center gap-4 pl-6 text-sm text-muted-foreground">
                    <span><span className="font-medium text-foreground">{selectedAvailSlot.hoursBooked}h</span> selected</span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Button
          onClick={handleAvailConfirm}
          disabled={!selectedAvailSlot || holdAvailability.isPending}
        >
          {holdAvailability.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <CalendarDays className="mr-2 h-4 w-4" />
          )}
          {isAlreadyEnrolled ? "Continue to Request" : "Continue to Payment"}
        </Button>
      </div>
    );
  }

  // ── Admin slot UI (GENERAL or PROGRAM without tutor) ──
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Alert>
        <Clock className="h-4 w-4" />
        <AlertDescription>
          Select a slot to hold it for{" "}
          <strong>{TEMP_HOLD_DURATION_MINUTES} minutes</strong> while you
          complete payment. If you don&apos;t finish in time, the slot will be
          released.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="h-4 w-4" />
            Available Time Slots
          </CardTitle>
          <CardDescription>
            Select an available slot to hold it.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <SlotCalendar
            sessionType={sessionType}
            selectedSlotId={selectedAdminSlot?.id ?? null}
            onSelectSlot={(slot) => setSelectedAdminSlot(slot)}
          />

          {selectedAdminSlot && (
            <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-foreground">
                  {formatSessionDateLong(
                    selectedAdminSlot.date.split("T")[0] + "T12:00:00Z",
                    systemTz
                  )}{" "}
                  · {formatSessionTime(selectedAdminSlot.startTime, systemTz)} – {selectedAdminSlot.endTime}
                </span>
                <Badge variant="secondary" className="ml-auto">
                  {selectedAdminSlot.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group"}
                </Badge>
              </div>

              {/* Consultation length is always the full admin slot window (fixed). */}
              {fixedSlotDuration && (
                <p className="text-sm text-muted-foreground">
                  Duration: <span className="font-medium text-foreground">{fixedSlotDuration}h</span> (fixed)
                </p>
              )}

              {fixedSlotDuration && (
                <p className="text-sm text-muted-foreground">
                  Fee:{" "}
                  {/* A CONFIGURED LK rate (incl. 0 = free) is authoritative for LK
                      learners; only an unconfigured (null) LKR rate falls back to GBP. */}
                  {isLK && lkrHourlyRate != null ? (
                    <span className="font-semibold text-foreground">
                      {lkrHourlyRate * fixedSlotDuration > 0
                        ? `LKR ${(lkrHourlyRate * fixedSlotDuration).toFixed(2)}`
                        : "Free"}
                    </span>
                  ) : (
                    <span className="font-semibold text-foreground">
                      {feePerHour * fixedSlotDuration > 0
                        ? `£${(feePerHour * fixedSlotDuration).toFixed(2)}`
                        : "Free"}
                    </span>
                  )}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {tempBook.isError && (
        <p className="text-sm text-destructive">{tempBook.error.message}</p>
      )}

      <Button
        onClick={handleAdminConfirm}
        disabled={!selectedAdminSlot || !fixedSlotDuration || tempBook.isPending}
      >
        {tempBook.isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Holding slot…
          </>
        ) : (
          <>
            <CalendarDays className="mr-2 h-4 w-4" />
            Hold this slot & Continue
          </>
        )}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 3 — Payment (manual bank transfer OR Stripe checkout)
// ---------------------------------------------------------------------------

const isGatewayMode =
  process.env.NEXT_PUBLIC_PAYMENT_METHOD === "payment_gateway";

// Reusable group-participant email collector (shared by the payment step so it is
// captured BEFORE payment in both the manual and gateway flows).
function GroupParticipants({
  emails,
  setEmails,
  maxGroupParticipants,
}: {
  emails: string[];
  setEmails: React.Dispatch<React.SetStateAction<string[]>>;
  maxGroupParticipants?: number | null;
}) {
  const atLimit = !!maxGroupParticipants && emails.length >= maxGroupParticipants;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="h-4 w-4" />
          Group Participants
        </CardTitle>
        <CardDescription>
          Add the email addresses of everyone joining this session. They will each receive the meeting link when the session is confirmed.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {emails.map((email, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              type="email"
              placeholder="participant@email.com"
              value={email}
              onChange={(e) =>
                setEmails((prev) => prev.map((v, i) => (i === index ? e.target.value : v)))
              }
              className="flex-1"
            />
            {emails.length > 1 && (
              <button
                type="button"
                onClick={() => setEmails((prev) => prev.filter((_, i) => i !== index))}
                className="rounded p-1 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {atLimit ? (
          <p className="text-xs text-muted-foreground">
            Maximum of {maxGroupParticipants} participant{maxGroupParticipants !== 1 ? "s" : ""} reached.
          </p>
        ) : (
          <button
            type="button"
            onClick={() => setEmails((prev) => [...prev, ""])}
            className="flex items-center gap-1.5 text-sm text-primary hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            Add another participant
          </button>
        )}
      </CardContent>
    </Card>
  );
}

function PaymentStep({
  category,
  sessionType,
  programmeId,
  programmeName,
  amount,
  hoursBooked,
  sessionTimePeriod,
  groupLiveDurationHours,
  generalSessionLKFee,
  selectedSlot,
  preferredTutorId,
  participantEmails,
  setParticipantEmails,
  maxGroupParticipants,
  expiresAt,
  onPaymentReady,
  onExpired,
}: {
  category: "GENERAL" | "PROGRAM";
  sessionType: "ONE_ON_ONE" | "GROUP";
  programmeId: string | null;
  programmeName: string | null;
  amount: number;
  hoursBooked?: number | null;
  sessionTimePeriod?: number | null;
  groupLiveDurationHours?: number | null;
  generalSessionLKFee: number | null;
  selectedSlot: BookingSlot | null;
  preferredTutorId: string | null;
  participantEmails: string[];
  setParticipantEmails: React.Dispatch<React.SetStateAction<string[]>>;
  maxGroupParticipants?: number | null;
  expiresAt: string;
  onPaymentReady: (paymentId: string) => void;
  onExpired: () => void;
}) {
  const isGroup = sessionType === "GROUP";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Group participants are collected BEFORE payment so both flows capture them. */}
      {isGroup && (
        <GroupParticipants
          emails={participantEmails}
          setEmails={setParticipantEmails}
          maxGroupParticipants={maxGroupParticipants}
        />
      )}

      {isGatewayMode ? (
        <GatewayPaymentStep
          category={category}
          sessionType={sessionType}
          programmeId={programmeId}
          hoursBooked={hoursBooked}
          groupLiveDurationHours={groupLiveDurationHours}
          selectedSlot={selectedSlot}
          preferredTutorId={preferredTutorId}
          participantEmails={participantEmails}
          expiresAt={expiresAt}
          onExpired={onExpired}
        />
      ) : (
        <ManualPaymentStep
          category={category}
          sessionType={sessionType}
          programmeId={programmeId}
          programmeName={programmeName}
          amount={amount}
          hoursBooked={hoursBooked}
          sessionTimePeriod={sessionTimePeriod}
          groupLiveDurationHours={groupLiveDurationHours}
          generalSessionLKFee={generalSessionLKFee}
          expiresAt={expiresAt}
          onPaymentReady={onPaymentReady}
          onExpired={onExpired}
        />
      )}
    </div>
  );
}

// -- Gateway (Stripe) payment sub-step ---

function GatewayPaymentStep({
  category,
  sessionType,
  programmeId,
  hoursBooked,
  groupLiveDurationHours,
  selectedSlot,
  preferredTutorId,
  participantEmails,
  expiresAt,
  onExpired,
}: {
  category: "GENERAL" | "PROGRAM";
  sessionType: "ONE_ON_ONE" | "GROUP";
  programmeId: string | null;
  hoursBooked?: number | null;
  groupLiveDurationHours?: number | null;
  selectedSlot: BookingSlot | null;
  preferredTutorId: string | null;
  participantEmails: string[];
  expiresAt: string;
  onExpired: () => void;
}) {
  const createCheckout = useCreateCheckoutSession();
  const hasTriggeredRef = useRef(false);
  const isGroup = sessionType === "GROUP";
  // Group sessions must have at least one participant before payment.
  const validParticipantCount = participantEmails
    .map((e) => e.trim())
    .filter(Boolean).length;
  const needsParticipant = isGroup && validParticipantCount < 1;

  // Pricing context only — the server derives amount & currency (incl. LKR for LK users).
  // PROGRAMME_GROUP intentionally omits `hours`: the server resolves the group
  // programme's hours from its configured `group-live-hours`, which can exceed the
  // consultation `hours` cap — so we never send it from the client.
  const pricing =
    category === "GENERAL"
      ? { kind: "GENERAL" as const, sessionType, hours: hoursBooked }
      : sessionType === "GROUP"
        ? { kind: "PROGRAMME_GROUP" as const, sessionType }
        : { kind: "PROGRAMME_FULL" as const, sessionType };

  function startCheckout() {
    if (needsParticipant) {
      toast.error("Add at least one participant before continuing.");
      return;
    }
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;

    // Send the booking intent with the checkout request. The server stores it on
    // the payment and the Stripe webhook creates the session once payment is
    // approved — so the booking no longer depends on this tab surviving the
    // redirect to Stripe and back.
    const booking = selectedSlot
      ? {
          kind: "SESSION_REQUEST" as const,
          payload: {
            preferredDate: selectedSlot.date.split("T")[0],
            preferredTime: selectedSlot.startTime,
            sessionType,
            sessionCategory: category,
            slotId: selectedSlot.id ?? null,
            programmeId: programmeId ?? null,
            preferredTutorId: preferredTutorId ?? null,
            hoursBooked: selectedSlot.hoursBooked ?? null,
            participantEmails: participantEmails.map((e) => e.trim()).filter(Boolean),
          },
        }
      : undefined;

    createCheckout.mutate(
      { programmeId: programmeId ?? undefined, pricing, booking },
      {
        onSuccess: (data) => {
          window.location.href = data.checkoutUrl;
        },
        onError: (err) => {
          toast.error(err.message);
          hasTriggeredRef.current = false;
        },
      }
    );
  }

  // 1-on-1 / consultation redirect straight to Stripe. Group sessions wait for the
  // learner to add participants (rendered above) and click to proceed.
  useEffect(() => {
    if (isGroup) return;
    startCheckout();
    return () => { hasTriggeredRef.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <CountdownTimer expiresAt={expiresAt} onExpired={onExpired} />

      {isGroup && !createCheckout.isPending && !createCheckout.isError && (
        <div className="flex flex-col items-end gap-2">
          {needsParticipant && (
            <p className="text-xs text-muted-foreground">
              Add at least one participant to continue.
            </p>
          )}
          <Button onClick={startCheckout} disabled={needsParticipant}>
            <Lock className="mr-2 h-4 w-4" />
            Proceed to secure payment
          </Button>
        </div>
      )}

      {createCheckout.isPending && (
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
            <p className="mt-4 font-medium text-foreground">
              Redirecting to secure checkout...
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              You&apos;ll be redirected to Stripe to complete your payment.
            </p>
          </CardContent>
        </Card>
      )}

      {createCheckout.isError && (
        <Card>
          <CardContent className="py-8 text-center">
            <AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
            <p className="text-destructive">
              {createCheckout.error.message}
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => {
                hasTriggeredRef.current = false;
                createCheckout.reset();
                startCheckout();
              }}
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// -- Manual (bank transfer) payment sub-step ---

function ManualPaymentStep({
  category,
  sessionType,
  programmeId,
  programmeName,
  amount,
  hoursBooked,
  sessionTimePeriod,
  groupLiveDurationHours,
  generalSessionLKFee,
  expiresAt,
  onPaymentReady,
  onExpired,
}: {
  category: "GENERAL" | "PROGRAM";
  sessionType: "ONE_ON_ONE" | "GROUP";
  programmeId: string | null;
  programmeName: string | null;
  amount: number;
  hoursBooked?: number | null;
  sessionTimePeriod?: number | null;
  groupLiveDurationHours?: number | null;
  generalSessionLKFee: number | null;
  expiresAt: string;
  onPaymentReady: (paymentId: string) => void;
  onExpired: () => void;
}) {
  const { data: detectedCountry } = useGeoCountry();
  const isLK = detectedCountry === "LK";
  const { data: defaultBankDetails, isLoading: defaultBankLoading } = useBankDetails(null);
  const { data: lkBankDetails, isLoading: lkBankLoading } = useBankDetails(isLK ? "LK" : null);
  const { data: countryPrices } = useCountryPrices(isLK && programmeId ? programmeId : null, isLK ? "LK" : undefined);

  // For Sri Lanka live sessions: stored price is an LKR hourly rate → multiply by hours
  // - PROGRAM GROUP: lkrHourlyRate (group-live) × hoursBooked (slot duration)
  // - PROGRAM ONE_ON_ONE first-time: lkrHourlyRate (live) × sessionTimePeriod
  // - GENERAL per-slot: lkrHourlyRate × hoursBooked
  const lkrDeliveryType = sessionType === "GROUP" ? "group-live" : "live";
  const lkrHourlyRate = programmeId
    ? (countryPrices?.find((cp) => cp.deliveryType === lkrDeliveryType)?.price ?? null)
    : generalSessionLKFee;
  const lkrHours = sessionType === "GROUP" ? (groupLiveDurationHours ?? hoursBooked) : (category === "PROGRAM" ? (sessionTimePeriod ?? hoursBooked) : hoursBooked);
  // LKR pricing only applies when user is LK AND the course has an LKR rate configured
  const showLkrPrice = isLK && !!lkrHourlyRate && !!lkrHours;
  // Use LK bank details only when LKR pricing applies; fall back to default (GBP) otherwise
  const bankDetails = showLkrPrice ? (lkBankDetails ?? defaultBankDetails) : defaultBankDetails;
  const bankLoading = defaultBankLoading || (isLK && lkBankLoading);
  const lkrTotal = showLkrPrice ? lkrHourlyRate! * lkrHours! : 0;
  const displayAmount = showLkrPrice ? lkrTotal : amount;
  const displayCurrency = showLkrPrice ? "LKR" : "GBP";
  const displaySymbol = showLkrPrice ? "LKR" : "£";

  const createPayment = useCreatePayment();
  const hasCreatedRef = useRef(false);

  useEffect(() => {
    if (hasCreatedRef.current) return;
    hasCreatedRef.current = true;
    createPayment.mutate(
      { programmeId: programmeId ?? undefined, amount: showLkrPrice ? lkrTotal : amount, currency: showLkrPrice ? "LKR" : undefined },
      {
        onError: (err) => {
          toast.error(err.message);
          hasCreatedRef.current = false;
        },
      }
    );
    return () => { hasCreatedRef.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const payment = createPayment.data;
  const isPreparing = createPayment.isPending || (!payment && !createPayment.isError);

  // If the reused payment already has proof uploaded, skip directly to confirm
  const alreadySubmittedRef = useRef(false);
  useEffect(() => {
    if (payment && payment.status === "SUBMITTED" && !alreadySubmittedRef.current) {
      alreadySubmittedRef.current = true;
      onPaymentReady(payment.id);
    }
  }, [payment, onPaymentReady]);

  if (bankLoading || isPreparing) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <CountdownTimer expiresAt={expiresAt} onExpired={onExpired} />
        <LoadingSpinner />
      </div>
    );
  }

  if (createPayment.isError || !payment) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <CountdownTimer expiresAt={expiresAt} onExpired={onExpired} />
        <Card>
          <CardContent className="py-8 text-center">
            <AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
            <p className="text-destructive">
              {createPayment.isError ? createPayment.error.message : "Failed to set up payment."}
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => {
                hasCreatedRef.current = false;
                createPayment.reset();
                createPayment.mutate(
                  { programmeId: programmeId ?? undefined, amount: showLkrPrice ? lkrTotal : amount, currency: showLkrPrice ? "LKR" : undefined },
                  { onError: (err) => toast.error(err.message) }
                );
              }}
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <CountdownTimer expiresAt={expiresAt} onExpired={onExpired} />

      {/* LK pricing alert — shown regardless of bank details being configured */}
      {showLkrPrice && (
        <Alert className="border-indigo-200 bg-indigo-50">
          <Info className="h-4 w-4 text-indigo-600" />
          <AlertDescription className="text-indigo-700">
            <span className="font-semibold">Special Sri Lanka pricing applies.</span>{" "}
            Please pay{" "}
            <span className="font-semibold">LKR {lkrTotal.toFixed(2)} LKR</span>
            {bankDetails ? " using the bank details below." : "."}
          </AlertDescription>
        </Alert>
      )}

      {/* Bank details card */}
      {bankDetails ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Payment Instructions
            </CardTitle>
            <CardDescription>
              Make a bank transfer using the details below, then upload your receipt.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                {category === "PROGRAM" && programmeName ? (
                  <>
                    Course: <span className="font-semibold">{programmeName}</span>
                    {displayAmount > 0 && (
                      <>
                        {" "}— <span className="font-semibold">{displaySymbol}{displayAmount.toFixed(2)} {displayCurrency}</span>
                      </>
                    )}
                  </>
                ) : (
                  "Consultation session — please transfer the session fee as instructed."
                )}
              </AlertDescription>
            </Alert>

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
                <p className="text-sm text-muted-foreground">{showLkrPrice ? "Branch / Sort Code" : "Sort Code"}</p>
                <p className="font-medium">{bankDetails.sortCode}</p>
              </div>
            </div>

            {displayAmount > 0 && (
              <div className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">Amount to pay</p>
                <p className="text-2xl font-bold">
                  {displaySymbol}{displayAmount.toFixed(2)}{" "}
                  <span className="text-base font-normal text-muted-foreground">{displayCurrency}</span>
                </p>
              </div>
            )}

            {bankDetails.instructions && (
              <div className="rounded-lg border p-4">
                <p className="text-sm font-medium text-foreground">Additional Instructions</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                  {bankDetails.instructions}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-8 text-center">
            <Info className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
            <p className="text-muted-foreground">
              Payment details are being set up. Please contact us for instructions.
            </p>
          </CardContent>
        </Card>
      )}

      <PaymentProofUpload
        paymentId={payment.id}
        currentStatus={payment.status}
        rejectionReason={payment.rejectionReason}
        currentProofUrl={payment.proofUrl}
        programmeName={programmeName}
        onUploadSuccess={() => onPaymentReady(payment.id)}
      />

      {payment.status === "SUBMITTED" && (
        <div className="flex justify-end">
          <Button onClick={() => onPaymentReady(payment.id)}>
            <CalendarDays className="mr-2 h-4 w-4" />
            Continue to Confirm
          </Button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4 — Confirm (notes + submit)
// ---------------------------------------------------------------------------

function ConfirmStep({
  paymentId,
  sessionType,
  sessionCategory,
  programmeId,
  programmeName,
  preferredTutorId,
  selectedSlot,
  expiresAt,
  isAlreadyEnrolled,
  collectParticipants,
  participantEmails,
  setParticipantEmails,
  maxGroupParticipants,
  onSuccess,
  onExpired,
}: {
  paymentId: string | null;
  sessionType: "ONE_ON_ONE" | "GROUP";
  sessionCategory: "GENERAL" | "PROGRAM";
  programmeId: string | null;
  programmeName: string | null;
  preferredTutorId: string | null;
  selectedSlot: BookingSlot;
  expiresAt: string;
  isAlreadyEnrolled?: boolean;
  // True when participants were NOT collected on an earlier payment step (free or
  // already-enrolled bookings skip it), so they must be entered here. A paid first
  // booking collects them before payment, so here it shows a read-only summary.
  collectParticipants?: boolean;
  participantEmails: string[];
  setParticipantEmails: React.Dispatch<React.SetStateAction<string[]>>;
  maxGroupParticipants?: number | null;
  onSuccess: () => void;
  onExpired: () => void;
}) {
  const [notes, setNotes] = useState("");
  const { mutate: submitRequest, isPending, isError, error } = useSessionRequest();

  const isGroup = sessionType === "GROUP";
  const needsParticipant =
    isGroup && participantEmails.map((e) => e.trim()).filter(Boolean).length < 1;

  function handleSubmit() {
    const validEmails = isGroup
      ? participantEmails.map((e) => e.trim()).filter((e) => e.length > 0)
      : [];

    if (isGroup && validEmails.length < 1) {
      toast.error("Add at least one participant before continuing.");
      return;
    }

    submitRequest(
      {
        preferredDate: selectedSlot.date.split("T")[0],
        preferredTime: selectedSlot.startTime,
        sessionType,
        sessionCategory,
        notes: notes || null,
        slotId: selectedSlot.id ?? null,
        paymentId,
        programmeId: programmeId ?? null,
        preferredTutorId: preferredTutorId ?? null,
        hoursBooked: selectedSlot.hoursBooked ?? null,
        participantEmails: validEmails.length > 0 ? validEmails : null,
      },
      { onSuccess }
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {!isAlreadyEnrolled && <CountdownTimer expiresAt={expiresAt} onExpired={onExpired} />}

      {/* Slot summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {isAlreadyEnrolled ? "Confirm Session" : "Your Selected Time"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
            <Clock className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-foreground">
              {formatSessionDateLong(
                selectedSlot.date.split("T")[0] + "T12:00:00Z",
                systemTz
              )}{" "}
              · {formatSessionTime(selectedSlot.startTime, systemTz)}–{selectedSlot.endTime}
            </span>
            {selectedSlot.sessionType && (
              <Badge variant="secondary" className="ml-auto">
                {selectedSlot.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group"}
              </Badge>
            )}
          </div>
          {programmeName && (
            <p className="mt-3 text-sm text-muted-foreground">
              Course: <span className="font-medium text-foreground">{programmeName}</span>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notes (Optional)</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Tell us what you'd like to focus on — e.g., speaking practice, exam tips, grammar"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Let us know about any specific areas or topics you&rsquo;d like to cover.
          </p>
        </CardContent>
      </Card>

      {/* Group participants:
          - Free + already-enrolled bookings skip the payment step, so collect them here.
          - Paid first bookings already collected them before payment → read-only summary.
          Keyed on the stable `collectParticipants` flag, NOT the email list (which changes
          as the learner types, which would otherwise flip the card to read-only mid-entry). */}
      {isGroup && collectParticipants && (
        <GroupParticipants
          emails={participantEmails}
          setEmails={setParticipantEmails}
          maxGroupParticipants={maxGroupParticipants}
        />
      )}
      {isGroup && !collectParticipants && participantEmails.some((e) => e.trim()) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4" />
              Group Participants
            </CardTitle>
            <CardDescription>
              These attendees will each receive the meeting link when the session is confirmed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm text-foreground">
              {participantEmails
                .map((e) => e.trim())
                .filter(Boolean)
                .map((email) => (
                  <li key={email} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                    {email}
                  </li>
                ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error?.message || "Something went wrong. Please try again."}
        </div>
      )}

      {needsParticipant && (
        <p className="text-xs text-muted-foreground">
          Add at least one participant to continue.
        </p>
      )}
      <Button onClick={handleSubmit} disabled={isPending || needsParticipant} className="w-full sm:w-auto">
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Submitting…
          </>
        ) : (
          "Submit Session Request"
        )}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page content
// ---------------------------------------------------------------------------

type Step = "category" | "slot" | "payment" | "form";

function SessionRequestContent() {
  const { session, status, isAuthorized, roleDashboard } = useRequireAuth(["learner"]);
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlProgrammeId = searchParams.get("programmeId");
  const urlProgrammeName = searchParams.get("programme");
  const urlAmountParam = searchParams.get("amount");
  // Set when returning from a successful Stripe checkout (gateway mode):
  // the payment is already APPROVED, so the payment step is skipped.
  const urlPaymentId = searchParams.get("paymentId");
  const generalOnly = searchParams.get("source") === "consultation";

  const { setPayment, clearPayment } = useSessionPaymentStore();
  const queryClient = useQueryClient();

  const { data: sessionRates, isLoading: sessionRatesLoading } = useQuery({
    queryKey: ["session-config"],
    queryFn: async () => {
      const res = await fetch("/api/v1/session-config");
      if (!res.ok) return null;
      return (await res.json()).data as { gbpRate: number | null; lkrRate: number | null; groupGbpRate: number | null; groupLkrRate: number | null; generalGroupMaxParticipants: number | null };
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const { data: detectedCountry } = useGeoCountry();
  const isLK = detectedCountry === "LK";
  const generalSessionFee = sessionRates?.gbpRate ?? null;
  const generalSessionLKFee = sessionRates?.lkrRate ?? getGeneralSessionLKFee();
  const groupSessionFee = sessionRates?.groupGbpRate ?? null;
  const groupSessionLKFee = sessionRates?.groupLkrRate ?? null;
  const generalGroupMaxParticipants = sessionRates?.generalGroupMaxParticipants ?? null;
  const consultationRatesReady = sessionRates !== null && sessionRates !== undefined;
  const releaseTempBooking = useReleaseTemporaryBooking();
  const releaseTutorHold = useReleaseTutorAvailabilityHold();

  const [step, setStep] = useState<Step>("category");
  const [sessionCategory, setSessionCategory] = useState<"GENERAL" | "PROGRAM">(
    urlProgrammeId ? "PROGRAM" : "GENERAL"
  );
  const [sessionType, setSessionType] = useState<"ONE_ON_ONE" | "GROUP">("ONE_ON_ONE");
  const [programmeId, setProgrammeId] = useState<string | null>(urlProgrammeId);
  const [programmeName, setProgrammeName] = useState<string | null>(urlProgrammeName);
  const [amount, setAmount] = useState<number>(
    urlAmountParam ? parseFloat(urlAmountParam) : 0
  );
  const [preferredTutorId, setPreferredTutorId] = useState<string | null>(null);
  const [liveHourlyRate, setLiveHourlyRate] = useState<number | null>(null);
  const [groupLiveHourlyRate, setGroupLiveHourlyRate] = useState<number | null>(null);
  const [groupLiveDurationHours, setGroupLiveDurationHours] = useState<number | null>(null);
  const [maxGroupParticipants, setMaxGroupParticipants] = useState<number | null>(null);
  const [sessionTimePeriod, setSessionTimePeriod] = useState<number | null>(null);
  const [enrollmentHoursRemaining, setEnrollmentHoursRemaining] = useState<number | null>(null);
  const [isAlreadyEnrolled, setIsAlreadyEnrolled] = useState(false);
  // True when the booking is free (rate resolves to 0) and so skips the payment step.
  // The ConfirmStep uses it to know group participants weren't collected earlier and
  // must be entered here (a stable flag, not derived from the email list which changes
  // as the learner types).
  const [isFreeBooking, setIsFreeBooking] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<BookingSlot | null>(null);
  const [tempBookingExpiresAt, setTempBookingExpiresAt] = useState<string | null>(null);
  const [activePaymentId, setActivePaymentId] = useState<string | null>(urlPaymentId);
  // Group participant emails — collected before payment, shared across the payment & confirm steps.
  const [participantEmails, setParticipantEmails] = useState<string[]>([""]);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
    if (status === "authenticated" && !isAuthorized) router.replace(roleDashboard);
  }, [status, isAuthorized, router]);

  if (status === "loading" || !session || !isAuthorized) return <LoadingSpinner />;

  function handleCategorySelected(opts: {
    category: "GENERAL" | "PROGRAM";
    sessionType: "ONE_ON_ONE" | "GROUP";
    programmeId: string | null;
    programmeName: string | null;
    preferredTutorId: string | null;
    liveHourlyRate: number | null;
    sessionTimePeriod: number | null;
    enrollmentHoursRemaining: number | null;
    groupLivePrice: number | null;
    groupLiveHourlyRate: number | null;
    groupLiveDurationHours: number | null;
    maxGroupParticipants: number | null;
  }) {
    setSessionCategory(opts.category);
    setSessionType(opts.sessionType);
    setProgrammeId(opts.programmeId);
    setProgrammeName(opts.programmeName);
    setPreferredTutorId(opts.preferredTutorId);
    setLiveHourlyRate(opts.liveHourlyRate);
    setGroupLiveHourlyRate(opts.groupLiveHourlyRate);
    setGroupLiveDurationHours(opts.groupLiveDurationHours);
    setMaxGroupParticipants(
      opts.category === "GENERAL" && opts.sessionType === "GROUP"
        ? generalGroupMaxParticipants
        : opts.maxGroupParticipants
    );
    setSessionTimePeriod(opts.sessionTimePeriod);
    setEnrollmentHoursRemaining(opts.enrollmentHoursRemaining);

    const alreadyEnrolled = opts.category === "PROGRAM" && (opts.enrollmentHoursRemaining ?? 0) > 0;
    setIsAlreadyEnrolled(alreadyEnrolled);

    if (opts.category === "GENERAL") {
      const selectedConsultationRate =
        opts.sessionType === "GROUP" ? (groupSessionFee ?? generalSessionFee) : generalSessionFee;

      if (selectedConsultationRate == null) {
        toast.error("Consultation rates are unavailable right now. Please refresh and try again.");
        return;
      }

      setAmount(selectedConsultationRate);
    } else if (!alreadyEnrolled) {
      if (opts.sessionType === "GROUP" && opts.groupLiveHourlyRate && opts.groupLiveDurationHours) {
        // Group session: hourly rate × duration
        setAmount(opts.groupLiveHourlyRate * opts.groupLiveDurationHours);
      } else if (opts.sessionType === "GROUP") {
        // Group session without duration configured — amount will be computed from slot in SlotStep
        setAmount(0);
      } else if (opts.liveHourlyRate && opts.sessionTimePeriod) {
        // 1-on-1 first-time PROGRAM booking: charge full programme amount upfront
        setAmount(opts.liveHourlyRate * opts.sessionTimePeriod);
      }
    }
    setStep("slot");
  }

  async function handleSlotBooked(slot: BookingSlot, expiresAt: string, computedAmount?: number) {
    setSelectedSlot(slot);
    setTempBookingExpiresAt(expiresAt);
    setIsFreeBooking(false); // only the free GENERAL branch below sets this true
    if (isAlreadyEnrolled) {
      // Already paid — skip payment, go straight to confirm
      setStep("form");
    } else if (activePaymentId && urlPaymentId === activePaymentId) {
      // Returning from a completed Stripe checkout — payment is already
      // approved, so skip the payment step
      setStep("form");
    } else {
      // GENERAL and GROUP PROGRAM: use computedAmount from SlotStep; 1-on-1 PROGRAM: amount already set upfront
      if ((sessionCategory === "GENERAL" || sessionType === "GROUP") && computedAmount != null) setAmount(computedAmount);
      const resolvedAmount = (sessionCategory === "GENERAL" || sessionType === "GROUP") && computedAmount != null ? computedAmount : amount;
      // Region picks the effective rate; the other currency is ignored entirely. An LK
      // learner uses the LKR rate (GBP never influences free/paid); everyone else GBP.
      const applicableLkrRate =
        sessionType === "GROUP" ? (groupSessionLKFee ?? generalSessionLKFee) : generalSessionLKFee;
      const applicableGbpRate =
        sessionType === "GROUP" ? groupSessionFee : generalSessionFee;
      const configuredConsultationRate =
        isLK && applicableLkrRate != null ? applicableLkrRate : applicableGbpRate;

      if (sessionCategory === "GENERAL" && configuredConsultationRate == null) {
        toast.error("Consultation rates are unavailable right now. Please refresh and try again.");
        return;
      }

      // Skip the payment step for a free GENERAL session (no money to collect) when:
      // 1. The effective (region-picked) consultation rate is available
      // 2. That rate is explicitly 0
      // 3. The resolved amount is also 0 for this booking
      // The free £0 payment is auto-approved server-side and the session route verifies
      // (region-aware) that the rate really is 0, so this can't bypass a real fee.
      const ratesConfirmedFree =
        sessionCategory === "GENERAL" &&
        configuredConsultationRate === 0 &&
        resolvedAmount === 0;

      setIsFreeBooking(ratesConfirmedFree);

      if (ratesConfirmedFree) {
        // Auto-create an approved free payment so the session API has a valid paymentId
        const res = await fetch("/api/v1/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ programmeId: programmeId ?? undefined, amount: 0 }),
        });
        if (res.ok) {
          const data = await res.json();
          setActivePaymentId(data.data?.id ?? null);
        }
        setStep("form");
      } else {
        setStep("payment");
      }
    }
  }

  function handlePaymentReady(paymentId: string) {
    setActivePaymentId(paymentId);
    setPayment(paymentId, "SUBMITTED");
    setStep("form");
  }

  function handleTempBookingExpired() {
    toast.error("Your payment window has expired. Please select a new time.", {
      duration: 6000,
    });
    if (selectedSlot?.id) {
      // Admin-created slot hold
      releaseTempBooking.mutate(selectedSlot.id);
    } else if (selectedSlot && preferredTutorId) {
      // Tutor availability hold
      releaseTutorHold.mutate({
        tutorId: preferredTutorId,
        date: selectedSlot.date,
        startTime: selectedSlot.startTime,
      });
    }
    setSelectedSlot(null);
    setTempBookingExpiresAt(null);
    // Keep a Stripe-paid payment (from the success-page redirect) attached;
    // only discard unpaid/manual flow payments
    setActivePaymentId(urlPaymentId);
    setStep("slot");
  }

  function handleSessionSubmitted() {
    // Release tutor availability hold now that the session is confirmed
    if (!selectedSlot?.id && selectedSlot && preferredTutorId) {
      releaseTutorHold.mutate({
        tutorId: preferredTutorId,
        date: selectedSlot.date,
        startTime: selectedSlot.startTime,
      });
    }
    clearPayment();
    queryClient.invalidateQueries({ queryKey: enrollmentKeys.mine() });
    router.push("/my-sessions");
  }

  function handleBackToCategory() {
    setStep("category");
  }

  function handleBackToSlot() {
    if (selectedSlot?.id) {
      // Admin-created slot hold
      releaseTempBooking.mutate(selectedSlot.id);
    } else if (selectedSlot && preferredTutorId) {
      // Tutor availability hold
      releaseTutorHold.mutate({
        tutorId: preferredTutorId,
        date: selectedSlot.date,
        startTime: selectedSlot.startTime,
      });
    }
    setSelectedSlot(null);
    setTempBookingExpiresAt(null);
    // Keep a Stripe-paid payment (from the success-page redirect) attached
    setActivePaymentId(urlPaymentId);
    setStep("slot");
  }

  function handleStepClick(stepNum: number) {
    if (stepNum === 1 && step === "slot") handleBackToCategory();
    if (stepNum === 2 && (step === "payment" || step === "form")) handleBackToSlot();
  }

  const stepNumber: Record<Step, number> = { category: 1, slot: 2, payment: 3, form: 4 };

  const step1Summary =
    step !== "category"
      ? [
        sessionCategory === "PROGRAM" && programmeName
          ? programmeName
          : "Consultation",
        sessionType === "GROUP" ? "Group" : "1-on-1",
      ].join(" · ")
      : null;

  const step2Summary =
    selectedSlot && step !== "category" && step !== "slot"
      ? `${formatSessionDateLong(
        selectedSlot.date.split("T")[0] + "T12:00:00Z",
        systemTz
      )} · ${formatSessionTime(selectedSlot.startTime, systemTz)}`
      : null;

  const stepSummaries = [step1Summary, step2Summary, null, null];

  // Cap the bookable hours by BOTH the per-session/programme duration and the learner's
  // remaining enrollment hours — the learner can never pick more than the tighter limit.
  const slotMaxHours = [enrollmentHoursRemaining, sessionTimePeriod]
    .filter((h): h is number => h != null && h > 0)
    .reduce<number | undefined>((min, h) => (min == null ? h : Math.min(min, h)), undefined);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title="Request a Session"
        description="Pick an available slot to hold it, then complete payment to confirm your booking."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "My Sessions", href: "/my-sessions" },
          { label: "Request Session" },
        ]}
      />

      <div className="mt-6 mb-8 flex items-center justify-between">
        <StepIndicator
          currentStep={stepNumber[step]}
          totalSteps={4}
          summaries={stepSummaries}
          onStepClick={handleStepClick}
        />
        {step === "slot" && (
          <Button variant="ghost" size="sm" onClick={handleBackToCategory}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back
          </Button>
        )}
        {(step === "payment" || step === "form") && (
          <Button variant="ghost" size="sm" onClick={handleBackToSlot}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back
          </Button>
        )}
      </div>

      {step === "category" && (
        <CategoryStep
          initialProgrammeId={programmeId ?? urlProgrammeId}
          initialCategory={sessionCategory}
          initialSessionType={sessionType}
          generalOnly={generalOnly}
          sessionRatesLoading={sessionRatesLoading}
          sessionRatesReady={consultationRatesReady}
          onContinue={handleCategorySelected}
        />
      )}

      {step === "slot" && (
        <SlotStep
          sessionType={sessionType}
          category={sessionCategory}
          preferredTutorId={preferredTutorId}
          maxHours={slotMaxHours}
          liveHourlyRate={sessionType === "GROUP" ? groupLiveHourlyRate : liveHourlyRate}
          groupLiveDurationHours={sessionType === "GROUP" ? groupLiveDurationHours : null}
          feePerHour={
            sessionCategory === "PROGRAM" && sessionType === "GROUP" && groupLiveHourlyRate
              ? groupLiveHourlyRate
              : sessionCategory === "PROGRAM" && liveHourlyRate
                ? liveHourlyRate
                : sessionType === "GROUP"
                  ? (groupSessionFee ?? generalSessionFee ?? 0)
                  : (generalSessionFee ?? 0)
          }
          programmeId={programmeId}
          generalSessionLKFee={sessionType === "GROUP" ? (groupSessionLKFee ?? generalSessionLKFee) : generalSessionLKFee}
          isAlreadyEnrolled={isAlreadyEnrolled}
          onSlotSelected={handleSlotBooked}
        />
      )}

      {step === "payment" && tempBookingExpiresAt && (
        <PaymentStep
          category={sessionCategory}
          sessionType={sessionType}
          programmeId={programmeId}
          programmeName={programmeName}
          amount={amount}
          groupLiveDurationHours={groupLiveDurationHours}
          hoursBooked={selectedSlot?.hoursBooked}
          sessionTimePeriod={sessionTimePeriod}
          generalSessionLKFee={sessionType === "GROUP" ? (groupSessionLKFee ?? generalSessionLKFee) : generalSessionLKFee}
          selectedSlot={selectedSlot}
          preferredTutorId={preferredTutorId}
          participantEmails={participantEmails}
          setParticipantEmails={setParticipantEmails}
          maxGroupParticipants={maxGroupParticipants}
          expiresAt={tempBookingExpiresAt}
          onPaymentReady={handlePaymentReady}
          onExpired={handleTempBookingExpired}
        />
      )}

      {step === "form" && selectedSlot && tempBookingExpiresAt && (isAlreadyEnrolled || activePaymentId) && (
        <ConfirmStep
          paymentId={activePaymentId}
          sessionType={sessionType}
          sessionCategory={sessionCategory}
          programmeId={programmeId}
          programmeName={programmeName}
          preferredTutorId={preferredTutorId}
          selectedSlot={selectedSlot}
          expiresAt={tempBookingExpiresAt}
          isAlreadyEnrolled={isAlreadyEnrolled}
          collectParticipants={isAlreadyEnrolled || isFreeBooking}
          participantEmails={participantEmails}
          setParticipantEmails={setParticipantEmails}
          maxGroupParticipants={maxGroupParticipants}
          onSuccess={handleSessionSubmitted}
          onExpired={handleTempBookingExpired}
        />
      )}
    </div>
  );
}

export default function SessionRequestPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <SessionRequestContent />
    </Suspense>
  );
}
