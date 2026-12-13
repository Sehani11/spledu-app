"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, CalendarDays, Clock, Loader2 } from "lucide-react";

import {
  sessionRequestSchema,
  type SessionRequestFormData,
} from "@/lib/validations/session";
import { useSessionRequest } from "@/hooks/api/use-sessions";
import { useProgrammes } from "@/hooks/api/use-programmes";
import { type SlotData } from "@/hooks/api/use-session-slots";
import { SlotCalendar } from "@/components/sessions/SlotCalendar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  formatSessionDateLong,
  formatSessionTime,
  getSystemTimezone,
} from "@/lib/utils/tz";

const systemTz = getSystemTimezone();

interface SessionRequestFormProps {
  /** Payment ID required for this session (must be SUBMITTED or APPROVED) */
  paymentId: string | null;
  /** Pre-selected programme ID — locks category to PROGRAM */
  initialProgrammeId?: string | null;
  /** Display name for the pre-selected programme */
  programmeName?: string | null;
  /** Session category already chosen in Step 1 */
  sessionCategory?: "GENERAL" | "PROGRAM";
  /** Called after session is successfully submitted */
  onSuccess?: () => void;
}

export function SessionRequestForm({
  paymentId,
  initialProgrammeId,
  programmeName,
  sessionCategory: initialCategory = "GENERAL",
  onSuccess,
}: SessionRequestFormProps) {
  const [selectedSlot, setSelectedSlot] = useState<SlotData | null>(null);

  const isLockedToProgram = !!initialProgrammeId;
  const lockedCategory = isLockedToProgram ? "PROGRAM" : initialCategory;

  const { data: programmes } = useProgrammes();

  const {
    mutate: submitRequest,
    isPending,
    isError,
    error,
  } = useSessionRequest();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SessionRequestFormData>({
    resolver: zodResolver(sessionRequestSchema),
    defaultValues: {
      sessionType: "ONE_ON_ONE",
      sessionCategory: lockedCategory,
      programmeId: initialProgrammeId ?? null,
      notes: "",
      paymentId: paymentId ?? null,
    },
  });

  const sessionType = watch("sessionType");

  // Keep paymentId in sync (e.g. if parent sets it after mount)
  useEffect(() => {
    if (paymentId) setValue("paymentId", paymentId);
  }, [paymentId, setValue]);

  function handleSlotSelect(slot: SlotData) {
    setSelectedSlot(slot);
    setValue("slotId", slot.id, { shouldValidate: true });
    const dateStr = slot.date.split("T")[0];
    setValue("preferredDate", dateStr, { shouldValidate: true });
    setValue("preferredTime", slot.startTime, { shouldValidate: true });
    setValue("sessionType", slot.sessionType, { shouldValidate: true });
  }

  const onSubmit = (data: SessionRequestFormData) => {
    if (isPending) return;
    submitRequest(
      {
        preferredDate: data.preferredDate,
        preferredTime: data.preferredTime,
        sessionType: data.sessionType,
        sessionCategory: data.sessionCategory,
        notes: data.notes || null,
        slotId: data.slotId ?? null,
        paymentId: data.paymentId ?? null,
        programmeId: data.programmeId ?? null,
      },
      { onSuccess }
    );
  };

  const selectedProgrammeName =
    programmeName ??
    programmes?.find((p) => p.id === initialProgrammeId)?.title;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Context banner */}
      {isLockedToProgram && selectedProgrammeName && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
          <BookOpen className="h-4 w-4 shrink-0 text-primary" />
          <p className="text-sm text-foreground">
            Booking a session for this course:{" "}
            <span className="font-semibold">{selectedProgrammeName}</span>
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {isError && (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error?.message || "Something went wrong. Please try again."}
          </div>
        )}

        {/* Meeting Format */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Meeting Format</CardTitle>
          </CardHeader>
          <CardContent>
            <RadioGroup
              value={sessionType}
              onValueChange={(value) =>
                setValue("sessionType", value as "ONE_ON_ONE" | "GROUP", {
                  shouldValidate: true,
                })
              }
              className="flex gap-4"
            >
              <label
                htmlFor="type-one-on-one"
                className="flex cursor-pointer items-center gap-2"
              >
                <RadioGroupItem value="ONE_ON_ONE" id="type-one-on-one" />
                <span className="text-sm font-medium">1-on-1 Session</span>
              </label>
              <label
                htmlFor="type-group"
                className="flex cursor-not-allowed items-center gap-2 opacity-50"
              >
                <RadioGroupItem value="GROUP" id="type-group" disabled />
                <span className="text-sm font-medium">Group Session</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  Coming Soon
                </span>
              </label>
            </RadioGroup>
            {errors.sessionType && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {errors.sessionType.message}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Slot Calendar */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4" />
              Select a Time Slot
            </CardTitle>
            <CardDescription>
              Choose from available time slots below. Slots shown are not yet
              booked.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SlotCalendar
              sessionType={sessionType}
              selectedSlotId={selectedSlot?.id ?? null}
              onSelectSlot={handleSlotSelect}
            />

            {selectedSlot && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
                <Clock className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-foreground">
                  Selected:{" "}
                  {formatSessionDateLong(
                    selectedSlot.date.split("T")[0] + "T12:00:00Z",
                    systemTz
                  )}{" "}
                  · {formatSessionTime(selectedSlot.startTime, systemTz)}–
                  {selectedSlot.endTime}
                </span>
                <Badge variant="secondary" className="ml-auto">
                  {selectedSlot.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group"}
                </Badge>
              </div>
            )}

            {errors.slotId && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                Please select a time slot.
              </p>
            )}
            {errors.preferredDate && !selectedSlot && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {errors.preferredDate.message}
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
            <div className="space-y-2">
              <Label htmlFor="notes" className="sr-only">
                Special notes
              </Label>
              <Textarea
                id="notes"
                placeholder="Tell us what you'd like to focus on — e.g., speaking practice, exam tips, grammar"
                rows={3}
                aria-invalid={!!errors.notes}
                {...register("notes")}
              />
              <p className="text-xs text-muted-foreground">
                Let us know about any specific areas or topics you&rsquo;d like
                to cover.
              </p>
              {errors.notes && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.notes.message}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={isPending || !selectedSlot}
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Submitting...
            </>
          ) : (
            "Submit Session Request"
          )}
        </Button>
      </form>
    </div>
  );
}
