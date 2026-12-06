import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cookies: vi.fn(),
  jwtVerify: vi.fn(),
  findMembership: vi.fn(),
}));

vi.mock("jose", () => ({
  SignJWT: class {},
  jwtVerify: mocks.jwtVerify,
}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));

vi.mock("../src/lib/db", () => ({
  db: {
    tenantMember: {
      findUnique: mocks.findMembership,
    },
  },
}));

import { requireTenant } from "../src/lib/auth";

describe("requireTenant", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.cookies.mockResolvedValue({ get: () => ({ value: "signed-session" }) });
    mocks.jwtVerify.mockResolvedValue({ payload: { uid: "user-1", tid: "tenant-1" } });
    mocks.findMembership.mockResolvedValue({ role: "OWNER", tenant: { id: "tenant-1", status: "ACTIVE" }, user: { sessionVersion: 0 } });
  });

  it("uses the signed tenant and user claims to verify membership", async () => {
    const result = await requireTenant();

    expect(mocks.findMembership).toHaveBeenCalledWith({
      where: { tenantId_userId: { tenantId: "tenant-1", userId: "user-1" } },
      include: { tenant: true, user: { select: { sessionVersion: true } } },
    });
    expect(result).toMatchObject({ uid: "user-1", tid: "tenant-1", role: "OWNER" });
  });

  it("rejects a signed-in user without membership in the session tenant", async () => {
    mocks.findMembership.mockResolvedValue(null);

    await expect(requireTenant()).rejects.toThrow("redirect:/login");
  });

  it("redirects tenant members away from suspended business dashboards", async () => {
    mocks.findMembership.mockResolvedValue({ role: "OWNER", tenant: { id: "tenant-1", status: "SUSPENDED" }, user: { sessionVersion: 0 } });

    await expect(requireTenant()).rejects.toThrow("redirect:/dashboard/suspended");
  });

  it("rejects tenant sessions issued before the password was reset", async () => {
    mocks.findMembership.mockResolvedValue({ role: "OWNER", tenant: { id: "tenant-1", status: "ACTIVE" }, user: { sessionVersion: 1 } });

    await expect(requireTenant()).rejects.toThrow("redirect:/login");
  });
});
