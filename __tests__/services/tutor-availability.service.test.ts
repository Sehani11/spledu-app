import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    tutorAvailability: { findMany: vi.fn() },
    tutorAvailabilityHold: { findMany: vi.fn() },
    session: { findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  addHoursToTime,
  checkTutorAvailabilityForSession,
} from "@/services/tutor-availability.service";

const db = prisma as unknown as {
  tutorAvailability: { findMany: ReturnType<typeof vi.fn> };
  tutorAvailabilityHold: { findMany: ReturnType<typeof vi.fn> };
  session: { findMany: ReturnType<typeof vi.fn> };
};

beforeEach(() => {
  vi.clearAllMocks();
  db.tutorAvailabilityHold.findMany.mockResolvedValue([]);
  db.session.findMany.mockResolvedValue([]);
});

describe("addHoursToTime", () => {
  it("adds whole and fractional hours", () => {
    expect(addHoursToTime("10:00", 1)).toBe("11:00");
    expect(addHoursToTime("10:00", 1.5)).toBe("11:30");
    expect(addHoursToTime("09:15", 0.75)).toBe("10:00");
  });

  it("wraps past midnight using modulo 24", () => {
    expect(addHoursToTime("23:30", 1)).toBe("00:30");
    expect(addHoursToTime("23:00", 2)).toBe("01:00");
  });
});

describe("checkTutorAvailabilityForSession", () => {
  // An every-day recurring 09:00–17:00 window (avoids day-of-week fragility)
  const everyDay = {
    type: "RECURRING",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startTime: "09:00",
    endTime: "17:00",
    repeatUntil: null,
    excludedDates: [] as string[],
    specificDate: null,
  };

  it("is available when a window fully covers the session and there are no conflicts", async () => {
    db.tutorAvailability.findMany.mockResolvedValueOnce([everyDay]);
    const res = await checkTutorAvailabilityForSession("t1", "2026-07-01", "10:00", 1);
    expect(res.available).toBe(true);
  });

  it("is unavailable when no window covers the requested time", async () => {
    db.tutorAvailability.findMany.mockResolvedValueOnce([
      { ...everyDay, startTime: "12:00" }, // starts after the 10:00 request
    ]);
    const res = await checkTutorAvailabilityForSession("t1", "2026-07-01", "10:00", 1);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/no availability window/i);
  });

  it("respects excludedDates and repeatUntil on recurring windows", async () => {
    db.tutorAvailability.findMany.mockResolvedValueOnce([
      { ...everyDay, excludedDates: ["2026-07-01"] },
    ]);
    expect((await checkTutorAvailabilityForSession("t1", "2026-07-01", "10:00", 1)).available).toBe(false);

    db.tutorAvailability.findMany.mockResolvedValueOnce([
      { ...everyDay, repeatUntil: "2026-06-30" }, // window ended before the date
    ]);
    expect((await checkTutorAvailabilityForSession("t1", "2026-07-01", "10:00", 1)).available).toBe(false);
  });

  it("blocks when an active hold overlaps the requested window", async () => {
    db.tutorAvailability.findMany.mockResolvedValueOnce([everyDay]);
    db.tutorAvailabilityHold.findMany.mockResolvedValueOnce([
      { startTime: "10:30", endTime: "11:30" },
    ]);
    const res = await checkTutorAvailabilityForSession("t1", "2026-07-01", "10:00", 1);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/temporarily held/i);
  });

  it("blocks when an existing booked session overlaps", async () => {
    db.tutorAvailability.findMany.mockResolvedValueOnce([everyDay]);
    db.session.findMany.mockResolvedValueOnce([
      { preferredDate: new Date("2026-07-01T10:30:00Z"), preferredTime: "10:30", hoursBooked: 1 },
    ]);
    const res = await checkTutorAvailabilityForSession("t1", "2026-07-01", "10:00", 1);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/already has a booked session/i);
  });

  it("ignores booked sessions on a different date", async () => {
    db.tutorAvailability.findMany.mockResolvedValueOnce([everyDay]);
    db.session.findMany.mockResolvedValueOnce([
      { preferredDate: new Date("2026-07-02T10:30:00Z"), preferredTime: "10:30", hoursBooked: 1 },
    ]);
    const res = await checkTutorAvailabilityForSession("t1", "2026-07-01", "10:00", 1);
    expect(res.available).toBe(true);
  });

  it("matches a SPECIFIC_DATE window only on its exact date", async () => {
    const specific = {
      type: "SPECIFIC_DATE",
      specificDate: "2026-07-01",
      startTime: "09:00",
      endTime: "17:00",
      daysOfWeek: [] as number[],
      repeatUntil: null,
      excludedDates: [] as string[],
    };
    db.tutorAvailability.findMany.mockResolvedValueOnce([specific]);
    expect((await checkTutorAvailabilityForSession("t1", "2026-07-01", "10:00", 1)).available).toBe(true);

    db.tutorAvailability.findMany.mockResolvedValueOnce([specific]);
    expect((await checkTutorAvailabilityForSession("t1", "2026-07-05", "10:00", 1)).available).toBe(false);
  });
});
