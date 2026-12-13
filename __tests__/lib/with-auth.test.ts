import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { getUser } })),
}));

const getUserByAuthId = vi.fn();
vi.mock("@/services/user.service", () => ({
  getUserByAuthId: (...a: unknown[]) => getUserByAuthId(...a),
}));

import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS, DB_ROLES } from "@/lib/constants/permissions";

const ctx = { params: Promise.resolve({}) } as any;
const req = {} as any;

function supaUser(role: string, id = "auth-uuid") {
  return { id, email: "auth@example.com", user_metadata: { role } };
}

beforeEach(() => vi.clearAllMocks());

describe("withAuth — authentication", () => {
  it("returns 401 when there is no session", async () => {
    getUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    const handler = vi.fn();
    const res = await withAuth(handler)(req, ctx);
    expect(res.status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns 401 when Supabase returns an error", async () => {
    getUser.mockResolvedValueOnce({ data: { user: null }, error: new Error("bad token") });
    const res = await withAuth(vi.fn())(req, ctx);
    expect(res.status).toBe(401);
  });

  it("returns 401 when the auth user has no matching active DB record", async () => {
    getUser.mockResolvedValueOnce({ data: { user: supaUser("LEARNER") }, error: null });
    getUserByAuthId.mockResolvedValueOnce(null); // deactivated / missing
    const res = await withAuth(vi.fn())(req, ctx);
    expect(res.status).toBe(401);
  });
});

describe("withAuth — authorization", () => {
  it("returns 403 when the role lacks the required permission", async () => {
    getUser.mockResolvedValueOnce({ data: { user: supaUser("LEARNER") }, error: null });
    const handler = vi.fn();
    const res = await withAuth(handler, { permission: PERMISSIONS.PAYMENT_MANAGE })(req, ctx);
    expect(res.status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns 403 when a legacy role restriction is not satisfied", async () => {
    getUser.mockResolvedValueOnce({ data: { user: supaUser("LEARNER") }, error: null });
    const res = await withAuth(vi.fn(), { roles: [DB_ROLES.ADMIN] })(req, ctx);
    expect(res.status).toBe(403);
  });

  it("allows an admin through a permission-gated handler", async () => {
    getUser.mockResolvedValueOnce({ data: { user: supaUser("ADMIN") }, error: null });
    getUserByAuthId.mockResolvedValueOnce({ id: "db-id", email: "db@example.com" });
    const handler = vi.fn(async () => new Response("ok", { status: 200 }));

    const res = await withAuth(handler, { permission: PERMISSIONS.PAYMENT_MANAGE })(req, ctx);

    expect(res.status).toBe(200);
    expect(handler).toHaveBeenCalledOnce();
    // handler receives the DB user id (NOT the Supabase auth id) and resolved role
    const authUser = handler.mock.calls[0][2];
    expect(authUser).toMatchObject({ id: "db-id", email: "db@example.com", role: "ADMIN" });
  });

  it("defaults an unknown role to LEARNER and still resolves the DB user", async () => {
    getUser.mockResolvedValueOnce({ data: { user: supaUser("WIZARD") }, error: null });
    getUserByAuthId.mockResolvedValueOnce({ id: "db-id", email: "db@example.com" });
    const handler = vi.fn(async () => new Response("ok"));
    await withAuth(handler)(req, ctx); // no permission required
    expect(handler.mock.calls[0][2].role).toBe("LEARNER");
  });
});
