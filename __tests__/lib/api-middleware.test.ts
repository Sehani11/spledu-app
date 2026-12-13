import { describe, expect, it } from "vitest";
import { withErrorHandler } from "@/lib/api/with-error-handler";
import { withRateLimit } from "@/lib/middleware/rate-limiter";

const ctx = { params: Promise.resolve({}) } as any;

function reqFromIp(ip: string) {
  return { headers: new Headers({ "x-forwarded-for": ip }) } as any;
}

describe("withErrorHandler — error mapping", () => {
  it("passes successful responses through unchanged", async () => {
    const handler = withErrorHandler(async () => new Response("ok", { status: 201 }));
    const res = await handler({} as any, ctx);
    expect(res.status).toBe(201);
  });

  it("maps Prisma P2025 to a 404 NOT_FOUND envelope", async () => {
    const handler = withErrorHandler(async () => {
      throw Object.assign(new Error("missing"), { code: "P2025" });
    });
    const res = await handler({} as any, ctx);
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("NOT_FOUND");
  });

  it("maps Prisma P2002 to a 409 CONFLICT", async () => {
    const handler = withErrorHandler(async () => {
      throw Object.assign(new Error("dup"), { code: "P2002" });
    });
    const res = await handler({} as any, ctx);
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("CONFLICT");
  });

  it("maps a Zod-style error (has `issues`) to a 400 VALIDATION_ERROR", async () => {
    const handler = withErrorHandler(async () => {
      throw { issues: [{ message: "bad field" }] };
    });
    const res = await handler({} as any, ctx);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.message).toContain("bad field");
  });

  it("maps unknown errors to a 500 INTERNAL_ERROR", async () => {
    const handler = withErrorHandler(async () => {
      throw new Error("boom");
    });
    const res = await handler({} as any, ctx);
    expect(res.status).toBe(500);
    expect((await res.json()).error.code).toBe("INTERNAL_ERROR");
  });
});

describe("withRateLimit", () => {
  it("allows requests under the limit and 429s once exceeded (per IP)", async () => {
    const handler = withRateLimit(async () => new Response("ok", { status: 200 }), {
      maxRequests: 3,
      windowMs: 60_000,
    });
    const ip = `203.0.113.${Math.floor(Math.random() * 250)}`; // unique IP per run

    expect((await handler(reqFromIp(ip), ctx)).status).toBe(200);
    expect((await handler(reqFromIp(ip), ctx)).status).toBe(200);
    expect((await handler(reqFromIp(ip), ctx)).status).toBe(200);
    // 4th request in the window is rejected
    expect((await handler(reqFromIp(ip), ctx)).status).toBe(429);
  });

  it("tracks limits independently per IP", async () => {
    const handler = withRateLimit(async () => new Response("ok", { status: 200 }), {
      maxRequests: 1,
      windowMs: 60_000,
    });
    const a = `198.51.100.${Math.floor(Math.random() * 250)}`;
    const b = `198.51.100.${Math.floor(Math.random() * 250)}.x`;

    expect((await handler(reqFromIp(a), ctx)).status).toBe(200);
    expect((await handler(reqFromIp(a), ctx)).status).toBe(429); // a exhausted
    expect((await handler(reqFromIp(b), ctx)).status).toBe(200); // b unaffected
  });
});
