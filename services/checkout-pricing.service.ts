import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import {
  DEFAULT_CURRENCY,
  getGeneralSessionFee,
  getGeneralSessionLKFee,
} from "@/lib/constants/payment";

/**
 * Server-side price resolution for Stripe checkout.
 *
 * The client sends a pricing *context* (what is being bought), never an amount.
 * The amount and currency are derived here from the same sources the manual
 * flow displays: Programme rates, ProgrammeCountryPrice (LKR), and the
 * consultation rates in SystemConfig (with env fallbacks).
 */

export type CheckoutPricingKind =
  | "PROGRAMME_FULL" // 1-on-1 programme booking — full programme fee upfront
  | "PROGRAMME_GROUP" // group-live programme session
  | "GENERAL"; // consultation (non-programme) session

export interface CheckoutPricingInput {
  kind: CheckoutPricingKind;
  programmeId?: string | null;
  sessionType?: "ONE_ON_ONE" | "GROUP";
  /** Slot duration in hours — only used where the price is per-hour (GENERAL, group fallback). */
  hours?: number | null;
  /** ISO 3166-1 alpha-2 country code detected server-side from request headers. */
  country?: string | null;
}

export interface ResolvedCheckoutPrice {
  amount: number;
  currency: string;
  title: string;
}

export class CheckoutPricingError extends Error {
  constructor(message: string, public userMessage: string) {
    super(message);
    this.name = "CheckoutPricingError";
  }
}

// Consultation rate keys — must match app/api/v1/session-config/route.ts
const CONFIG_KEYS = {
  GBP: "general_session_hourly_rate",
  LKR: "general_session_lk_hourly_rate",
  GROUP_GBP: "group_session_hourly_rate",
  GROUP_LKR: "group_session_lk_hourly_rate",
} as const;

function clampHours(hours: number | null | undefined): number {
  if (!hours || !Number.isFinite(hours) || hours <= 0) return 1;
  return Math.min(hours, 12);
}

export async function resolveCheckoutPrice(
  input: CheckoutPricingInput
): Promise<ResolvedCheckoutPrice> {
  const isLK = input.country === "LK";

  if (input.kind === "GENERAL") {
    return resolveGeneralPrice(input, isLK);
  }

  if (!input.programmeId) {
    throw new CheckoutPricingError(
      `programmeId is required for ${input.kind} checkout`,
      "We couldn't determine the price for this booking. Please try again."
    );
  }

  const programme = await prisma.programme.findUnique({
    where: { id: input.programmeId, isActive: true, ...notDeleted },
  });

  if (!programme) {
    throw new CheckoutPricingError(
      `Programme ${input.programmeId} not found or inactive`,
      "The selected programme is no longer available."
    );
  }

  const countryPrices = isLK
    ? await prisma.programmeCountryPrice.findMany({
        where: { programmeId: programme.id, country: "LK" },
      })
    : [];

  if (input.kind === "PROGRAMME_FULL") {
    // Live-session length in hours. `liveSessionDurationHours` is what admins set in
    // the form and what every price display (programme page, card, booking summary)
    // multiplies the rate by; `sessionTimePeriod` is a legacy fallback that's null on
    // current programmes. Mirror the booking page's `liveSessionDurationHours ??
    // sessionTimePeriod` so the charged amount matches the displayed one in BOTH
    // currencies (previously the LKR branch only saw sessionTimePeriod and so charged
    // rate × 1 while the UI showed rate × duration).
    const liveHours =
      programme.liveSessionDurationHours ?? programme.sessionTimePeriod ?? null;

    // LKR: stored country price is an hourly rate (deliveryType "live") × programme hours
    const lkPrice = countryPrices.find((cp) => cp.deliveryType === "live");
    if (lkPrice) {
      return {
        amount: lkPrice.price * (liveHours ?? clampHours(input.hours)),
        currency: lkPrice.currency || "LKR",
        title: programme.title,
      };
    }

    // GBP: hourly rate × programme hours, falling back to the fixed programme price
    const amount =
      programme.liveHourlyRate != null && liveHours
        ? programme.liveHourlyRate * liveHours
        : programme.price;

    if (!amount || amount <= 0) {
      throw new CheckoutPricingError(
        `Programme ${programme.id} has no price configured`,
        "This programme does not have a price configured yet."
      );
    }

    return { amount, currency: DEFAULT_CURRENCY, title: programme.title };
  }

  // PROGRAMME_GROUP
  const pricing =
    (programme.deliveryPricing as Record<string, number> | null) ?? {};
  const groupHours = pricing["group-live-hours"] ?? clampHours(input.hours);

  // LKR: country price for "group-live" is an hourly rate
  const lkGroupPrice = countryPrices.find(
    (cp) => cp.deliveryType === "group-live"
  );
  if (lkGroupPrice) {
    return {
      amount: lkGroupPrice.price * groupHours,
      currency: lkGroupPrice.currency || "LKR",
      title: programme.title,
    };
  }

  // GBP: group-live hourly rate, falling back to the 1-on-1 live rate
  const groupRate = pricing["group-live-rate"] ?? programme.liveHourlyRate;
  if (!groupRate || groupRate <= 0) {
    throw new CheckoutPricingError(
      `Programme ${programme.id} has no group session rate configured`,
      "This programme does not have a group session rate configured yet."
    );
  }

  return {
    amount: groupRate * groupHours,
    currency: DEFAULT_CURRENCY,
    title: programme.title,
  };
}

async function resolveGeneralPrice(
  input: CheckoutPricingInput,
  isLK: boolean
): Promise<ResolvedCheckoutPrice> {
  const isGroup = input.sessionType === "GROUP";
  const hours = clampHours(input.hours);

  const records = await prisma.systemConfig.findMany({
    where: { key: { in: Object.values(CONFIG_KEYS) } },
  });
  const map = Object.fromEntries(
    records.map((r) => [r.key, parseFloat(r.value)])
  );

  if (isLK) {
    const lkrRate = isGroup
      ? map[CONFIG_KEYS.GROUP_LKR] ?? map[CONFIG_KEYS.LKR] ?? getGeneralSessionLKFee()
      : map[CONFIG_KEYS.LKR] ?? getGeneralSessionLKFee();
    // A CONFIGURED LKR rate is authoritative for LK learners — including 0, which means
    // a FREE consultation. It does NOT fall back to the GBP rate. Only a fully
    // unconfigured LKR rate (null) falls through to the GBP default below.
    if (lkrRate != null && Number.isFinite(lkrRate)) {
      return {
        amount: Math.max(0, lkrRate) * hours,
        currency: "LKR",
        title: "Consultation Session",
      };
    }
    // No LKR rate configured at all — fall through to GBP.
  }

  const gbpRate = isGroup
    ? map[CONFIG_KEYS.GROUP_GBP] ?? map[CONFIG_KEYS.GBP] ?? getGeneralSessionFee()
    : map[CONFIG_KEYS.GBP] ?? getGeneralSessionFee();

  // A GBP rate of 0 (or unconfigured/invalid) likewise means a FREE session rather than
  // an error, so the booking proceeds without payment.
  const safeRate = Number.isFinite(gbpRate) && gbpRate > 0 ? gbpRate : 0;

  return {
    amount: safeRate * hours,
    currency: DEFAULT_CURRENCY,
    title: "Consultation Session",
  };
}
