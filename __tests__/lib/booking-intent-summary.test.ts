import { describe, expect, it } from "vitest";

import { summarizeSessionAttempt } from "@/lib/booking-intent-summary";

describe("summarizeSessionAttempt", () => {
  it("summarizes a session with date, time and hours", () => {
    expect(
      summarizeSessionAttempt({ preferredDate: "2026-07-01", preferredTime: "10:00", hoursBooked: 1 })
    ).toEqual({ kind: "SESSION_REQUEST", label: "Session on 1 Jul 2026 at 10:00 (1h)", sessionCount: 1 });
  });

  it("omits the hours suffix when hoursBooked is null", () => {
    const s = summarizeSessionAttempt({ preferredDate: "2026-07-01", preferredTime: "10:00", hoursBooked: null });
    expect(s?.label).toBe("Session on 1 Jul 2026 at 10:00");
  });

  it("omits the time when preferredTime is null", () => {
    const s = summarizeSessionAttempt({ preferredDate: "2026-07-01", preferredTime: null, hoursBooked: 2 });
    expect(s?.label).toBe("Session on 1 Jul 2026 (2h)");
  });

  it("accepts a Date object for preferredDate", () => {
    const s = summarizeSessionAttempt({
      preferredDate: new Date("2026-07-01T00:00:00Z"),
      preferredTime: "09:00",
      hoursBooked: 1,
    });
    expect(s?.label).toContain("Jul 2026");
  });

  it("returns null when there is no session", () => {
    expect(summarizeSessionAttempt(null)).toBeNull();
  });

  it("falls back to the raw string for an unparseable date", () => {
    const s = summarizeSessionAttempt({ preferredDate: "not-a-date", preferredTime: "10:00", hoursBooked: 1 });
    expect(s?.label).toContain("not-a-date");
  });
});
