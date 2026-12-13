import { beforeEach, describe, expect, it, vi } from "vitest";

// Deep coverage of the "release after TEMP_HOLD_DURATION_MS" half of the slot lifecycle:
// when a temp lock's QStash timer fires, the webhook deletes the hold so the
// slot returns to the available pool. Idempotent — a hold already removed by an
// early book/release must not error.

// Pass the handler through untouched (skip signature verification).
vi.mock("@upstash/qstash/nextjs", () => ({
  verifySignatureAppRouter: (handler: (req: Request) => unknown) => handler,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    slotTemporaryBooking: { delete: vi.fn() },
    tutorAvailabilityHold: { delete: vi.fn() },
  },
}));

// The route imports these at module load; stub them so loading the route is cheap
// and the email/payment/session paths never run for the expiry events under test.
vi.mock("@/services/email.service", () => ({
  sendWelcomeEmail: vi.fn(),
  sendPaymentSubmittedAdminEmail: vi.fn(),
  sendPaymentApprovedEmail: vi.fn(),
  sendPaymentRejectedEmail: vi.fn(),
  sendSessionRequestedAdminEmail: vi.fn(),
  sendSessionApprovedEmail: vi.fn(),
  sendGroupSessionInviteEmail: vi.fn(),
  sendSessionRejectedEmail: vi.fn(),
  sendSessionRescheduledEmail: vi.fn(),
  sendSessionCancelledEmail: vi.fn(),
  sendSessionReminder24hEmail: vi.fn(),
  sendSessionReminder1hEmail: vi.fn(),
}));
vi.mock("@/services/payment.service", () => ({ getPaymentById: vi.fn() }));
vi.mock("@/services/session.service", () => ({ getSessionById: vi.fn() }));
vi.mock("@/lib/utils/tz", () => ({
  formatSessionDateLong: vi.fn(() => ""),
  formatSessionTime: vi.fn(() => ""),
}));

import { prisma } from "@/lib/prisma";
import { POST } from "@/app/api/v1/webhooks/qstash/route";

const db = prisma as unknown as {
  slotTemporaryBooking: { delete: ReturnType<typeof vi.fn> };
  tutorAvailabilityHold: { delete: ReturnType<typeof vi.fn> };
};

function fire(eventType: string, payload: Record<string, string>) {
  return POST(
    new Request("http://localhost/api/v1/webhooks/qstash", {
      method: "POST",
      body: JSON.stringify({ eventType, payload }),
    })
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  db.slotTemporaryBooking.delete.mockResolvedValue({});
  db.tutorAvailabilityHold.delete.mockResolvedValue({});
});

describe("slot.temporary-booking.expired — releases the SessionSlot lock", () => {
  it("deletes the temporary booking so the slot is available again", async () => {
    const res = await fire("slot.temporary-booking.expired", {
      temporaryBookingId: "hold-1",
      slotId: "slot-1",
    });

    expect(db.slotTemporaryBooking.delete).toHaveBeenCalledWith({ where: { id: "hold-1" } });
    expect(await res.json()).toEqual({ success: true });
  });

  it("is idempotent: a hold already removed (booked/released early) does not error", async () => {
    db.slotTemporaryBooking.delete.mockRejectedValueOnce(
      Object.assign(new Error("record not found"), { code: "P2025" })
    );
    const res = await fire("slot.temporary-booking.expired", { temporaryBookingId: "gone" });
    expect(await res.json()).toEqual({ success: true });
  });

  it("does nothing when no booking id is supplied", async () => {
    await fire("slot.temporary-booking.expired", {});
    expect(db.slotTemporaryBooking.delete).not.toHaveBeenCalled();
  });
});

describe("tutor-availability.hold.expired — releases the tutor window lock", () => {
  it("deletes the hold so the tutor window frees up", async () => {
    const res = await fire("tutor-availability.hold.expired", { holdId: "tah-1" });

    expect(db.tutorAvailabilityHold.delete).toHaveBeenCalledWith({ where: { id: "tah-1" } });
    expect(await res.json()).toEqual({ success: true });
  });

  it("is idempotent when the hold was already removed", async () => {
    db.tutorAvailabilityHold.delete.mockRejectedValueOnce(
      Object.assign(new Error("record not found"), { code: "P2025" })
    );
    const res = await fire("tutor-availability.hold.expired", { holdId: "gone" });
    expect(await res.json()).toEqual({ success: true });
  });

  it("does nothing when no hold id is supplied", async () => {
    await fire("tutor-availability.hold.expired", {});
    expect(db.tutorAvailabilityHold.delete).not.toHaveBeenCalled();
  });
});
