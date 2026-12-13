import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isGoogleMeetConfigured } from "@/services/google-meet.service";

const ENV_KEYS = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN"] as const;

describe("isGoogleMeetConfigured", () => {
  const saved: Record<string, string | undefined> = {};
  beforeEach(() => {
    for (const k of ENV_KEYS) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
  });
  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("is false when any credential is missing", () => {
    expect(isGoogleMeetConfigured()).toBe(false);
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    expect(isGoogleMeetConfigured()).toBe(false); // refresh token still missing
  });

  it("is true only when all three credentials are present", () => {
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    process.env.GOOGLE_REFRESH_TOKEN = "refresh";
    expect(isGoogleMeetConfigured()).toBe(true);
  });
});
