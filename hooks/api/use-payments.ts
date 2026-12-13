"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LIVE_UPDATE_INTERVAL } from "@/lib/utils/live-update-interval";
import type { PendingBooking } from "@/lib/validations/checkout";
import type { BookingAttemptSummary } from "@/lib/booking-intent-summary";

export const paymentKeys = {
  all: ["payments"] as const,
  stats: ["payments", "stats"] as const,
  bankDetails: ["payments", "bank-details"] as const,
  list: (filters?: Record<string, string>) =>
    ["payments", { ...filters }] as const,
  detail: (id: string) => ["payments", id] as const,
  admin: (filters?: Record<string, string>) =>
    ["payments", "admin", { ...filters }] as const,
};

export function usePaymentStats() {
  return useQuery({
    queryKey: paymentKeys.stats,
    queryFn: async () => {
      const res = await fetch("/api/v1/payments/stats");
      if (!res.ok) throw new Error("Failed to fetch payment stats");
      const json = await res.json();
      return json.data as { totalRevenue: number; revenues: Record<string, number>; approvedCount: number };
    },
  });
}

export interface BankDetailsData {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  sortCode: string;
  instructions: string | null;
  country: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

async function fetchBankDetails(country?: string | null): Promise<BankDetailsData | null> {
  const params = country ? `?country=${encodeURIComponent(country)}` : "";
  const res = await fetch(`/api/v1/payments/bank-details${params}`);
  if (!res.ok) throw new Error("Failed to fetch bank details");
  const json = await res.json();
  return json.data;
}

export function useBankDetails(country?: string | null) {
  return useQuery({
    queryKey: [...paymentKeys.bankDetails, country ?? "default"],
    queryFn: () => fetchBankDetails(country),
  });
}

export interface CountryPriceData {
  id: string;
  programmeId: string;
  country: string;
  deliveryType: string;
  price: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export function useCountryPrices(programmeId: string | null | undefined, country?: string) {
  return useQuery({
    queryKey: ["programmes", programmeId, "country-prices", country ?? "all"],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (country) params.set("country", country);
      const res = await fetch(`/api/v1/programmes/${programmeId}/country-prices?${params}`);
      if (!res.ok) throw new Error("Failed to fetch country prices");
      const json = await res.json();
      return json.data as CountryPriceData[];
    },
    enabled: !!programmeId,
  });
}

export function useUpsertCountryPrice(programmeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      country: string;
      deliveryType: string;
      price: number;
      currency?: string;
    }) => {
      const res = await fetch(`/api/v1/programmes/${programmeId}/country-prices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to save country price");
      }
      const json = await res.json();
      return json.data as CountryPriceData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programmes", programmeId, "country-prices"] });
    },
  });
}

export function useDeleteCountryPrice(programmeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ country, deliveryType }: { country: string; deliveryType: string }) => {
      const params = new URLSearchParams({ country, deliveryType });
      const res = await fetch(`/api/v1/programmes/${programmeId}/country-prices?${params}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to delete country price");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programmes", programmeId, "country-prices"] });
    },
  });
}

export function useGeoCountry() {
  return useQuery({
    queryKey: ["geo", "country"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/v1/geo");
        if (!res.ok) return null;
        const json = await res.json();
        return (json.data?.country as string | null) ?? null;
      } catch {
        return null;
      }
    },
  });
}

export interface PaymentData {
  id: string;
  userId: string;
  programmeId: string | null;
  amount: number;
  currency: string;
  status: "PENDING" | "SUBMITTED" | "APPROVED" | "REJECTED" | "REFUNDED";
  method: "MANUAL" | "PAYMENT_GATEWAY";
  proofUrl: string | null;
  gatewayProvider: string | null;
  gatewaySessionId: string | null;
  rejectionReason: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  user?: { id: string; fullName: string; email: string };
  programme?: { id: string; title: string; slug: string } | null;
  /** Sum of completed refunds (admin list only). Less than `amount` ⇒ partial refund. */
  refundedAmount?: number;
  /** Type of the linked session (admin list only) — used to label consultation payments. */
  sessionType?: "ONE_ON_ONE" | "GROUP" | null;
  /** True when a session/booking is already linked to this payment (detail only). */
  hasSession?: boolean;
  /**
   * Compact summary of the booking the learner tried to make, present only when
   * a gateway payment has no session yet (failed/abandoned/processing). Null
   * once the webhook has created the booking.
   */
  bookingAttempt?: BookingAttemptSummary | null;
}

/**
 * Fetches a 1-hour signed URL for viewing a payment proof image.
 * Only called when the payment has a proofUrl (GCS object path).
 */
export function usePaymentProofUrl(paymentId: string | null, hasProof: boolean) {
  return useQuery({
    queryKey: ["payments", paymentId, "proof-url"],
    queryFn: async () => {
      const res = await fetch(`/api/v1/payments/${paymentId}/proof-url`);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error?.userMessage || "Failed to fetch proof URL");
      }
      const json = await res.json();
      return json.data.signedUrl as string;
    },
    enabled: !!paymentId && hasProof,
    staleTime: 0,
    retry: 1,
  });
}

export function usePayment(paymentId: string | null) {
  return useQuery({
    queryKey: paymentKeys.detail(paymentId || ""),
    queryFn: async () => {
      const res = await fetch(`/api/v1/payments/${paymentId}`);
      if (!res.ok) throw new Error("Failed to fetch payment");
      const json = await res.json();
      return json.data as PaymentData;
    },
    enabled: !!paymentId,
  });
}

export interface UserPaymentsPagination {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function useUserPayments(
  filters?: { status?: string; search?: string; sortOrder?: "asc" | "desc" },
  page = 1,
  pageSize = 10
) {
  const queryParams = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (filters?.status) queryParams.set("status", filters.status);
  if (filters?.search) queryParams.set("search", filters.search);
  if (filters?.sortOrder) queryParams.set("sortOrder", filters.sortOrder);

  return useQuery({
    queryKey: [...paymentKeys.list(filters as Record<string, string>), page, pageSize],
    queryFn: async () => {
      const res = await fetch(`/api/v1/payments?${queryParams}`);
      if (!res.ok) throw new Error("Failed to fetch payments");
      const json = await res.json();
      return json.data as { items: PaymentData[]; pagination: UserPaymentsPagination };
    },
    refetchInterval: LIVE_UPDATE_INTERVAL,
  });
}

export function useUploadPaymentProof(paymentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/v1/payments/${paymentId}/proof`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to upload payment proof"
        );
      }
      const json = await res.json();
      return json.data as { payment: PaymentData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: paymentKeys.detail(paymentId),
      });
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    },
  });
}

/**
 * Re-opens Stripe checkout for a failed/abandoned gateway payment, reusing its
 * stored booking intent. Returns a fresh checkout URL for client-side redirect.
 */
export function useCreatePayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { programmeId?: string | null; amount?: number; currency?: string }) => {
      const res = await fetch("/api/v1/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to create payment"
        );
      }
      const json = await res.json();
      return json.data as PaymentData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    },
  });
}

export interface PaymentsPagination {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function useAllPayments(filters?: { status?: string; sortOrder?: 'asc' | 'desc'; search?: string }, page = 1, pageSize = 10) {
  const queryParams = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (filters?.status) queryParams.set("status", filters.status);
  if (filters?.sortOrder) queryParams.set("sortOrder", filters.sortOrder);
  if (filters?.search) queryParams.set("search", filters.search);

  return useQuery({
    queryKey: [...paymentKeys.admin(filters as Record<string, string>), page, pageSize],
    queryFn: async () => {
      const res = await fetch(`/api/v1/admin/payments?${queryParams}`);
      if (!res.ok) throw new Error("Failed to fetch payments");
      const json = await res.json();
      return json.data as { items: PaymentData[]; pagination: PaymentsPagination };
    },
  });
}

export function useApprovePayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (paymentId: string) => {
      const res = await fetch(`/api/v1/payments/${paymentId}/approve`, {
        method: "PATCH",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to approve payment"
        );
      }
      const json = await res.json();
      return json.data as { payment: PaymentData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.admin() });
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      // Refresh sessions list so payment.status is up-to-date in SessionReviewDialog
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
}

export function useRejectPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      paymentId,
      rejectionReason,
    }: {
      paymentId: string;
      rejectionReason: string;
    }) => {
      const res = await fetch(`/api/v1/payments/${paymentId}/reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rejectionReason }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to reject payment"
        );
      }
      const json = await res.json();
      return json.data as { payment: PaymentData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.admin() });
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      // Refresh sessions list so payment.status is up-to-date in SessionReviewDialog
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
}

export function useUpsertBankDetails() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      bankName: string;
      accountName: string;
      accountNumber: string;
      sortCode: string;
      instructions?: string | null;
      country?: string | null;
    }) => {
      const res = await fetch("/api/v1/payments/bank-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to save bank details"
        );
      }
      const json = await res.json();
      return json.data as BankDetailsData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.bankDetails });
    },
  });
}

/**
 * Pricing context sent to the checkout API. The server derives the amount and
 * currency (incl. LKR regional pricing) — the client never sends a price.
 */
export interface CheckoutPricingContext {
  kind: "PROGRAMME_FULL" | "PROGRAMME_GROUP" | "GENERAL";
  sessionType?: "ONE_ON_ONE" | "GROUP";
  /** Slot duration in hours — used for per-hour pricing (GENERAL, group fallback) */
  hours?: number | null;
}

/**
 * Creates a Stripe Checkout Session and returns the checkout URL.
 * Used when NEXT_PUBLIC_PAYMENT_METHOD = "payment_gateway".
 */
export function useCreateCheckoutSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      programmeId?: string | null;
      pricing: CheckoutPricingContext;
      /** Booking intent finalized by the Stripe webhook after payment approval. */
      booking?: PendingBooking;
      successUrl?: string;
      cancelUrl?: string;
    }) => {
      const res = await fetch("/api/v1/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to create checkout session"
        );
      }
      const json = await res.json();
      return json.data as { paymentId: string; checkoutUrl: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    },
  });
}
