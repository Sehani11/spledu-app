"use client";

import { useQuery } from "@tanstack/react-query";

/**
 * Legacy payment hooks — Stripe logic removed in Story 4.1.
 * These hooks return empty data to prevent build errors in pages
 * that still reference them (e.g. admin overview).
 * New payment hooks: hooks/api/use-payments.ts
 */

interface LegacyPayment {
  id: string;
  userName: string;
  description: string;
  amount: number;
  method: string;
  status: string;
  createdAt: string;
}

export const usePayments = (filters?: { status?: string }) => {
  return useQuery<LegacyPayment[]>({
    queryKey: ["payments-legacy", filters],
    queryFn: async () => [],
    staleTime: Infinity,
  });
};

export const usePaymentStats = () => {
  return useQuery({
    queryKey: ["payments-legacy", "stats"],
    queryFn: async () => ({
      totalRevenue: 0,
      succeededCount: 0,
      failedCount: 0,
      refundTotal: 0,
    }),
    staleTime: Infinity,
  });
};

export const useRecentPayments = (limit = 5) => {
  return useQuery<LegacyPayment[]>({
    queryKey: ["payments-legacy", "recent", limit],
    queryFn: async () => [],
    staleTime: Infinity,
  });
};
