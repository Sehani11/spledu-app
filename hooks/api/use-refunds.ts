"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { paymentKeys } from "./use-payments";

export interface RefundData {
  id: string;
  paymentId: string;
  amount: number;
  currency: string;
  reason: string;
  method: "MANUAL" | "PAYMENT_GATEWAY";
  status: "PENDING" | "COMPLETED" | "FAILED";
  proofUrl: string | null;
  gatewayRefundId: string | null;
  sessionsCancelled: boolean;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
  payment?: {
    id: string;
    amount: number;
    currency: string;
    status: string;
    method: string;
    proofUrl: string | null;
    gatewayTransactionId: string | null;
    createdAt: string;
    paidAt: string | null;
    user: { id: string; fullName: string; email: string; phone?: string | null };
    programme: { id: string; title: string } | null;
  };
}

export const refundKeys = {
  all: ["refunds"] as const,
  admin: (filters?: Record<string, string>) => ["refunds", "admin", { ...filters }] as const,
  byPayment: (paymentId: string) => ["refunds", "payment", paymentId] as const,
  proofUrl: (paymentId: string) => ["refunds", "proof-url", paymentId] as const,
};

export function usePaymentRefunds(paymentId: string | null) {
  return useQuery({
    queryKey: refundKeys.byPayment(paymentId ?? ""),
    queryFn: async () => {
      const res = await fetch(`/api/v1/payments/${paymentId}/refund`);
      if (!res.ok) throw new Error("Failed to fetch refunds");
      const json = await res.json();
      return json.data as RefundData[];
    },
    enabled: !!paymentId,
  });
}

export function useAllRefunds(filters?: { status?: string; sortOrder?: 'asc' | 'desc'; search?: string }, page = 1, pageSize = 10) {
  const queryParams = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (filters?.status) queryParams.set("status", filters.status);
  if (filters?.sortOrder) queryParams.set("sortOrder", filters.sortOrder);
  if (filters?.search) queryParams.set("search", filters.search);

  return useQuery({
    queryKey: [...refundKeys.admin(filters as Record<string, string>), page, pageSize],
    queryFn: async () => {
      const res = await fetch(`/api/v1/admin/refunds?${queryParams}`);
      if (!res.ok) throw new Error("Failed to fetch refunds");
      const json = await res.json();
      return json.data as {
        items: RefundData[];
        pagination: { total: number; page: number; pageSize: number; pageCount: number };
      };
    },
  });
}

export function useCreateRefund() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      paymentId: string;
      amount: number;
      reason: string;
      method: "MANUAL" | "PAYMENT_GATEWAY";
      cancelSessions: boolean;
      file?: File;
    }) => {
      const formData = new FormData();
      formData.append("amount", String(data.amount));
      formData.append("reason", data.reason);
      formData.append("method", data.method);
      formData.append("cancelSessions", String(data.cancelSessions));
      if (data.file) {
        formData.append("file", data.file);
      }

      const res = await fetch(`/api/v1/payments/${data.paymentId}/refund`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to process refund");
      }
      const json = await res.json();
      return json.data as { refund: RefundData };
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.admin() });
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      queryClient.invalidateQueries({ queryKey: refundKeys.all });
      queryClient.invalidateQueries({ queryKey: refundKeys.byPayment(variables.paymentId) });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
}

export function useUploadRefundProof(paymentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/v1/payments/${paymentId}/refund/proof`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to upload refund proof");
      }
      const json = await res.json();
      return json.data as { refund: RefundData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: refundKeys.byPayment(paymentId) });
      queryClient.invalidateQueries({ queryKey: refundKeys.all });
    },
  });
}

export function useCancelRefundSessions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (refundId: string) => {
      const res = await fetch(`/api/v1/admin/refunds/${refundId}/cancel-sessions`, {
        method: "POST",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to cancel sessions");
      }
      const json = await res.json();
      return json.data as { refund: RefundData };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: refundKeys.all });
      queryClient.invalidateQueries({ queryKey: refundKeys.byPayment(data.refund.paymentId) });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
}

export function useRefundProofUrl(paymentId: string | null, hasProof: boolean) {
  return useQuery({
    queryKey: refundKeys.proofUrl(paymentId ?? ""),
    queryFn: async () => {
      const res = await fetch(`/api/v1/payments/${paymentId}/refund/proof-url`);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error?.userMessage || "Failed to fetch refund proof URL");
      }
      const json = await res.json();
      return json.data.signedUrl as string;
    },
    enabled: !!paymentId && hasProof,
    staleTime: 0,
    retry: 1,
  });
}
