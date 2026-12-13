import { describe, expect, it } from "vitest";
import { pendingBookingSchema } from "@/lib/validations/checkout";

// The booking intent the client sends to /api/v1/payments/checkout and that the
// webhook later reads off the Payment row to create the session/booking.
describe("pendingBookingSchema — SESSION_REQUEST", () => {
  const valid = {
    kind: "SESSION_REQUEST",
    payload: {
      preferredDate: "2026-07-01",
      preferredTime: "10:00",
      sessionType: "ONE_ON_ONE",
      sessionCategory: "PROGRAM",
      slotId: "11111111-1111-1111-1111-111111111111",
      programmeId: "22222222-2222-2222-2222-222222222222",
      preferredTutorId: "33333333-3333-3333-3333-333333333333",
      hoursBooked: 1,
      participantEmails: ["friend@example.com"],
    },
  };

  it("accepts a fully-specified single-slot request", () => {
    expect(pendingBookingSchema.safeParse(valid).success).toBe(true);
  });

  it("defaults participantEmails to [] when omitted", () => {
    const { participantEmails, ...payload } = valid.payload;
    void participantEmails;
    const parsed = pendingBookingSchema.safeParse({ ...valid, payload });
    expect(parsed.success).toBe(true);
    if (parsed.success && parsed.data.kind === "SESSION_REQUEST") {
      expect(parsed.data.payload.participantEmails).toEqual([]);
    }
  });

  it("allows nullable optional ids (consultation with no programme/tutor)", () => {
    const parsed = pendingBookingSchema.safeParse({
      kind: "SESSION_REQUEST",
      payload: {
        preferredDate: "2026-07-01",
        preferredTime: "09:30",
        sessionType: "ONE_ON_ONE",
        sessionCategory: "GENERAL",
        slotId: null,
        programmeId: null,
        preferredTutorId: null,
        hoursBooked: null,
      },
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects an unpadded time like 9:00", () => {
    const parsed = pendingBookingSchema.safeParse({
      ...valid,
      payload: { ...valid.payload, preferredTime: "9:00" },
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects a participant email without a TLD", () => {
    const parsed = pendingBookingSchema.safeParse({
      ...valid,
      payload: { ...valid.payload, participantEmails: ["bob@localhost"] },
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects hoursBooked of 0 (must be positive)", () => {
    const parsed = pendingBookingSchema.safeParse({
      ...valid,
      payload: { ...valid.payload, hoursBooked: 0 },
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects an empty-string uuid", () => {
    const parsed = pendingBookingSchema.safeParse({
      ...valid,
      payload: { ...valid.payload, slotId: "" },
    });
    expect(parsed.success).toBe(false);
  });
});

describe("pendingBookingSchema — TUTOR_BOOKING", () => {
  const valid = {
    kind: "TUTOR_BOOKING",
    payload: {
      programmeId: "22222222-2222-2222-2222-222222222222",
      tutorId: "33333333-3333-3333-3333-333333333333",
      sessions: [
        { date: "2026-07-01", startTime: "10:00", endTime: "11:00", hours: 1 },
      ],
      bookingType: "ALL_AT_ONCE",
      notes: "Looking forward to it",
    },
  };

  it("accepts a multi-session tutor booking", () => {
    expect(pendingBookingSchema.safeParse(valid).success).toBe(true);
  });

  it("requires at least one session", () => {
    const parsed = pendingBookingSchema.safeParse({
      ...valid,
      payload: { ...valid.payload, sessions: [] },
    });
    expect(parsed.success).toBe(false);
  });

  it("requires programmeId and tutorId to be uuids", () => {
    const parsed = pendingBookingSchema.safeParse({
      ...valid,
      payload: { ...valid.payload, tutorId: "not-a-uuid" },
    });
    expect(parsed.success).toBe(false);
  });

  it("allows notes to be null/omitted", () => {
    const { notes, ...payload } = valid.payload;
    void notes;
    expect(
      pendingBookingSchema.safeParse({ ...valid, payload }).success
    ).toBe(true);
  });
});

describe("pendingBookingSchema — discriminator", () => {
  it("rejects an unknown kind", () => {
    expect(
      pendingBookingSchema.safeParse({ kind: "MYSTERY", payload: {} }).success
    ).toBe(false);
  });
});
