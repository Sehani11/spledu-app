import { create } from "zustand";

type PaymentStatus = "PENDING" | "SUBMITTED" | "APPROVED";

interface SessionPaymentState {
  /** The payment ID created for the current session request flow */
  paymentId: string | null;
  /** Status of that payment */
  paymentStatus: PaymentStatus | null;
  /** Set the payment after creation or proof upload */
  setPayment: (id: string, status: PaymentStatus) => void;
  /** Clear after successful session submission or on page reset */
  clearPayment: () => void;
}

export const useSessionPaymentStore = create<SessionPaymentState>((set) => ({
  paymentId: null,
  paymentStatus: null,
  setPayment: (id, status) => set({ paymentId: id, paymentStatus: status }),
  clearPayment: () => set({ paymentId: null, paymentStatus: null }),
}));
