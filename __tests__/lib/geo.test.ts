import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getCountryFromHeaders } from "@/lib/geo";

function headers(init: Record<string, string>): Headers {
  return new Headers(init);
}

describe("getCountryFromHeaders", () => {
  const prevDevCountry = process.env.NEXT_PUBLIC_DEV_COUNTRY;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_DEV_COUNTRY;
  });
  afterEach(() => {
    if (prevDevCountry === undefined) delete process.env.NEXT_PUBLIC_DEV_COUNTRY;
    else process.env.NEXT_PUBLIC_DEV_COUNTRY = prevDevCountry;
  });

  it("prefers the Vercel header", () => {
    expect(
      getCountryFromHeaders(headers({ "x-vercel-ip-country": "GB", "cf-ipcountry": "LK" }))
    ).toBe("GB");
  });

  it("falls back to the Cloudflare header when Vercel header is absent", () => {
    expect(getCountryFromHeaders(headers({ "cf-ipcountry": "LK" }))).toBe("LK");
  });

  it("falls back to NEXT_PUBLIC_DEV_COUNTRY when no geo headers are present", () => {
    process.env.NEXT_PUBLIC_DEV_COUNTRY = "LK";
    expect(getCountryFromHeaders(headers({}))).toBe("LK");
  });

  it("prefers real geo headers over the dev override", () => {
    process.env.NEXT_PUBLIC_DEV_COUNTRY = "LK";
    expect(getCountryFromHeaders(headers({ "x-vercel-ip-country": "GB" }))).toBe("GB");
  });

  it("returns null when nothing is available", () => {
    expect(getCountryFromHeaders(headers({}))).toBeNull();
  });
});
