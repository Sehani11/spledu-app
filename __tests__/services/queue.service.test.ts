import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { publishJSON, ClientMock } = vi.hoisted(() => {
  const publishJSON = vi.fn();
  const ClientMock = vi.fn(function () { return { publishJSON }; });
  return { publishJSON, ClientMock };
});
vi.mock("@upstash/qstash", () => ({ Client: ClientMock }));

import { publishEvent, scheduleDelayedEvent } from "@/services/queue.service";

/** Options passed to the most recent `new Client(...)` call. */
const lastClientOpts = () => ClientMock.mock.calls.at(-1)?.[0] as any;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.QSTASH_TOKEN = "test-token";
  delete process.env.QSTASH_URL;
});

describe("publishEvent — best effort", () => {
  it("returns the QStash message id on success", async () => {
    publishJSON.mockResolvedValueOnce({ messageId: "msg-1" });
    const id = await publishEvent("payment.approved", { paymentId: "p1" });
    expect(id).toBe("msg-1");
    expect(publishJSON).toHaveBeenCalledWith(
      expect.objectContaining({ body: { eventType: "payment.approved", payload: { paymentId: "p1" } } })
    );
  });

  it("returns null (never throws) when QStash fails", async () => {
    publishJSON.mockRejectedValueOnce(new Error("loopback address ::1"));
    const id = await publishEvent("payment.approved", { paymentId: "p1" });
    expect(id).toBeNull();
  });
});

describe("scheduleDelayedEvent — best effort", () => {
  it("passes notBefore and returns the id on success", async () => {
    publishJSON.mockResolvedValueOnce({ messageId: "msg-2" });
    const id = await scheduleDelayedEvent("session.reminder", { sessionId: "s1" }, 1893456000);
    expect(id).toBe("msg-2");
    expect(publishJSON.mock.calls[0][0].notBefore).toBe(1893456000);
  });

  it("returns null when scheduling fails", async () => {
    publishJSON.mockRejectedValueOnce(new Error("down"));
    expect(await scheduleDelayedEvent("session.reminder", {}, 1)).toBeNull();
  });
});

describe("client configuration", () => {
  it("points the client at QSTASH_URL when set (local dev server)", async () => {
    process.env.QSTASH_URL = "http://localhost:8080";
    publishJSON.mockResolvedValueOnce({ messageId: "x" });
    await publishEvent("e", {});
    expect(lastClientOpts()).toMatchObject({ token: "test-token", baseUrl: "http://localhost:8080" });
  });

  it("omits baseUrl when QSTASH_URL is unset (cloud default)", async () => {
    publishJSON.mockResolvedValueOnce({ messageId: "x" });
    await publishEvent("e", {});
    expect(lastClientOpts().baseUrl).toBeUndefined();
  });
});
