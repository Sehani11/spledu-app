import { describe, expect, it } from "vitest";
import { registerSchema, resetPasswordSchema } from "@/lib/validations/auth";
import { bankDetailsSchema, rejectionReasonSchema } from "@/lib/validations/payment";
import {
  sessionRequestSchema,
  createSlotSchema,
  createRecurringSlotSchema,
} from "@/lib/validations/session";

const futureDate = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
const pastDate = "2020-01-01";

// ───────────────────────── auth ─────────────────────────

describe("registerSchema", () => {
  const valid = {
    fullName: "Jo Bloggs",
    email: "jo@example.com",
    phone: "+44 7700 900000",
    countryCode: "GB",
    password: "password1",
    confirmPassword: "password1",
  };

  it("accepts a well-formed registration", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const res = registerSchema.safeParse({ ...valid, confirmPassword: "different1" });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues.some((i) => /do not match/.test(i.message))).toBe(true);
  });

  it("rejects short passwords and invalid emails", () => {
    expect(registerSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
  });

  it("rejects malformed phone numbers", () => {
    expect(registerSchema.safeParse({ ...valid, phone: "abc!!!" }).success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("requires matching 8+ char passwords", () => {
    expect(resetPasswordSchema.safeParse({ password: "password1", confirmPassword: "password1" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ password: "password1", confirmPassword: "nope" }).success).toBe(false);
  });
});

// ───────────────────────── payment ─────────────────────────

describe("bankDetailsSchema", () => {
  const valid = {
    bankName: "Test Bank",
    accountName: "SPL Ltd",
    accountNumber: "12345678",
    sortCode: "12-34-56",
  };

  it("accepts valid bank details and uppercases the country code", () => {
    const res = bankDetailsSchema.safeParse({ ...valid, country: "lk" });
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.country).toBe("LK");
  });

  it("enforces the XX-XX-XX sort code format", () => {
    expect(bankDetailsSchema.safeParse({ ...valid, sortCode: "123456" }).success).toBe(false);
    expect(bankDetailsSchema.safeParse({ ...valid, sortCode: "12-34-56" }).success).toBe(true);
  });

  it("rejects a 3-character country code", () => {
    expect(bankDetailsSchema.safeParse({ ...valid, country: "GBR" }).success).toBe(false);
  });
});

describe("rejectionReasonSchema", () => {
  it("requires at least 10 characters", () => {
    expect(rejectionReasonSchema.safeParse({ rejectionReason: "too short" }).success).toBe(false);
    expect(rejectionReasonSchema.safeParse({ rejectionReason: "A perfectly valid reason" }).success).toBe(true);
  });
});

// ───────────────────────── session ─────────────────────────

describe("sessionRequestSchema", () => {
  const valid = {
    preferredDate: futureDate,
    preferredTime: "14:30",
    sessionType: "ONE_ON_ONE",
  };

  it("accepts a future date and valid time, defaulting category to GENERAL", () => {
    const res = sessionRequestSchema.safeParse(valid);
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.sessionCategory).toBe("GENERAL");
  });

  it("rejects a past preferred date", () => {
    const res = sessionRequestSchema.safeParse({ ...valid, preferredDate: pastDate });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues.some((i) => /future date/.test(i.message))).toBe(true);
  });

  it("rejects malformed times", () => {
    expect(sessionRequestSchema.safeParse({ ...valid, preferredTime: "25:00" }).success).toBe(false);
    expect(sessionRequestSchema.safeParse({ ...valid, preferredTime: "9:5" }).success).toBe(false);
  });

  it("rejects non-uuid ids and non-positive hours", () => {
    expect(sessionRequestSchema.safeParse({ ...valid, programmeId: "not-a-uuid" }).success).toBe(false);
    expect(sessionRequestSchema.safeParse({ ...valid, hoursBooked: 0 }).success).toBe(false);
  });

  it("validates participant emails", () => {
    expect(sessionRequestSchema.safeParse({ ...valid, participantEmails: ["bad"] }).success).toBe(false);
    expect(sessionRequestSchema.safeParse({ ...valid, participantEmails: ["ok@x.com"] }).success).toBe(true);
  });
});

describe("createSlotSchema / createRecurringSlotSchema", () => {
  it("validates slot time formats", () => {
    expect(createSlotSchema.safeParse({ date: futureDate, startTime: "09:00", endTime: "10:00", sessionType: "GROUP" }).success).toBe(true);
    expect(createSlotSchema.safeParse({ date: futureDate, startTime: "9am", endTime: "10:00", sessionType: "GROUP" }).success).toBe(false);
  });

  it("validates recurring day-of-week bounds and a future repeatUntil", () => {
    const base = { dayOfWeek: 3, startTime: "09:00", endTime: "10:00", sessionType: "ONE_ON_ONE", repeatUntil: futureDate };
    expect(createRecurringSlotSchema.safeParse(base).success).toBe(true);
    expect(createRecurringSlotSchema.safeParse({ ...base, dayOfWeek: 7 }).success).toBe(false);
    expect(createRecurringSlotSchema.safeParse({ ...base, repeatUntil: pastDate }).success).toBe(false);
  });
});
