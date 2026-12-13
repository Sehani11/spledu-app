import { describe, expect, it } from "vitest";
import { formatCurrency } from "@/lib/utils/currency";

describe("formatCurrency", () => {
  it("renders GBP with the £ symbol", () => {
    expect(formatCurrency(200, "GBP")).toBe("£200.00");
    expect(formatCurrency(0, "GBP")).toBe("£0.00");
    expect(formatCurrency(1234.5, "GBP")).toBe("£1234.50");
  });

  it("renders non-GBP currencies with the ISO code prefix", () => {
    expect(formatCurrency(60000, "LKR")).toBe("LKR 60000.00");
    expect(formatCurrency(99.9, "USD")).toBe("USD 99.90");
  });

  it("uppercases lowercase currency codes", () => {
    expect(formatCurrency(50, "lkr")).toBe("LKR 50.00");
    expect(formatCurrency(50, "gbp")).toBe("£50.00");
  });

  it("defaults to GBP when currency is null or undefined", () => {
    expect(formatCurrency(10, null)).toBe("£10.00");
    expect(formatCurrency(10, undefined)).toBe("£10.00");
  });

  it("always shows two decimal places", () => {
    expect(formatCurrency(5, "GBP")).toBe("£5.00");
    expect(formatCurrency(5.1, "LKR")).toBe("LKR 5.10");
  });
});
