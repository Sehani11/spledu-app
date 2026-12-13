import { describe, expect, it } from "vitest";

import { classifyStripeCheckoutError } from "@/lib/stripe-errors";

describe("classifyStripeCheckoutError", () => {
  it("classifies a below-minimum amount as amount_too_small", () => {
    const err = {
      type: "StripeInvalidRequestError",
      code: "amount_too_small",
      message: "The Checkout Session's total amount must convert to at least 50 cents.",
    };
    expect(classifyStripeCheckoutError(err)).toEqual({
      code: "amount_too_small",
      message: err.message,
    });
  });

  it("classifies other StripeInvalidRequestErrors as invalid_request", () => {
    const err = {
      type: "StripeInvalidRequestError",
      code: "parameter_unknown",
      message: "Received unknown parameter: foo",
    };
    expect(classifyStripeCheckoutError(err)).toEqual({
      code: "invalid_request",
      message: err.message,
    });
  });

  it("falls back to a default message when Stripe gives none", () => {
    const err = { type: "StripeInvalidRequestError", code: "amount_too_small" };
    expect(classifyStripeCheckoutError(err)?.message).toBe("Stripe rejected the checkout request");
  });

  it("returns null for non-Stripe errors (so the caller rethrows → 500)", () => {
    expect(classifyStripeCheckoutError(new Error("DB down"))).toBeNull();
    expect(classifyStripeCheckoutError({ type: "StripeAPIError", code: "x" })).toBeNull();
    expect(classifyStripeCheckoutError(null)).toBeNull();
    expect(classifyStripeCheckoutError("oops")).toBeNull();
  });
});
