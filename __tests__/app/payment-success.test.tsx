import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// --- Mocks for Next.js + toast (no router/provider in a unit test) ---
let searchParamString = "paymentId=pay-1";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(searchParamString),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import PaymentSuccessPage from "@/app/(protected)/payments/success/page";

function jsonResponse(body: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => body,
  } as Response;
}

let fetchMock: ReturnType<typeof vi.fn>;
let paymentRecord: Record<string, unknown>;

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PaymentSuccessPage />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  searchParamString = "paymentId=pay-1";

  // Default: an approved payment whose booking was already created by the webhook.
  paymentRecord = {
    id: "pay-1",
    status: "APPROVED",
    programmeId: "prog-1",
    programme: { id: "prog-1", title: "IELTS", slug: "ielts" },
    amount: 200,
    currency: "GBP",
    hasSession: true,
  };

  fetchMock = vi.fn(async (url: string | URL | Request) => {
    const u = String(url);
    if (u.includes("/api/v1/payments/pay-1")) {
      return jsonResponse({ data: paymentRecord });
    }
    return jsonResponse({ data: {} });
  });
  global.fetch = fetchMock as unknown as typeof fetch;
});

// The success page is now DISPLAY-ONLY: the webhook is the single writer that
// approves the payment and creates the booking. The page polls payment status
// and never POSTs to /api/v1/sessions itself.
describe("PaymentSuccess — display-only confirmation", () => {
  it("never POSTs a session request (the webhook creates the booking)", async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/Payment Complete/i)).toBeInTheDocument();
    });

    const postCall = fetchMock.mock.calls.find(
      ([, opts]) => (opts as RequestInit | undefined)?.method === "POST"
    );
    expect(postCall).toBeUndefined();
  });

  it("shows 'View My Sessions' when the webhook already created the booking", async () => {
    paymentRecord = { ...paymentRecord, hasSession: true };
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/View My Sessions/i)).toBeInTheDocument();
      expect(
        screen.getByText(/has been booked and sent for tutor review/i)
      ).toBeInTheDocument();
    });
  });

  it("shows 'Schedule My Session' for a booking-less programme purchase", async () => {
    paymentRecord = { ...paymentRecord, hasSession: false };
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/Schedule My Session/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/View My Sessions/i)).not.toBeInTheDocument();
  });

  it("shows the confirming/loading state while the payment is still SUBMITTED", async () => {
    paymentRecord = { ...paymentRecord, status: "SUBMITTED", hasSession: false };
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/Confirming your payment/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Payment Complete/i)).not.toBeInTheDocument();
  });

  it("shows a failure state for a REJECTED payment", async () => {
    paymentRecord = {
      ...paymentRecord,
      status: "REJECTED",
      hasSession: false,
      rejectionReason: "Card declined",
    };
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/Payment Not Completed/i)).toBeInTheDocument();
      expect(screen.getByText(/Card declined/i)).toBeInTheDocument();
    });
  });
});
