import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cookies: vi.fn(),
  jwtVerify: vi.fn(),
  findUser: vi.fn(),
}));

vi.mock("jose", () => ({ SignJWT: class {}, jwtVerify: mocks.jwtVerify }));
vi.mock("next/headers", () => ({ cookies: mocks.cookies }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: mocks.findUser } } }));

import { getPlatformAdmin, requirePlatformAdmin } from "../src/lib/admin-auth";

describe("platform admin authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AUTH_SECRET = "test-secret";
    mocks.cookies.mockResolvedValue({ get: (name: string) => name === "bookit_admin_session" ? { value: "signed-admin-session" } : undefined });
    mocks.jwtVerify.mockResolvedValue({ payload: { aid: "admin-1", kind: "platform-admin" } });
    mocks.findUser.mockResolvedValue({ id: "admin-1", name: "Admin", email: "admin@example.com", platformRole: "SUPPORT", sessionVersion: 0 });
  });

  it("rechecks the platform role against the database", async () => {
    await expect(requirePlatformAdmin()).resolves.toMatchObject({ id: "admin-1", platformRole: "SUPPORT" });
    expect(mocks.findUser).toHaveBeenCalledWith({
      where: { id: "admin-1" },
      select: { id: true, name: true, email: true, platformRole: true, sessionVersion: true },
    });
  });

  it("denies SUPPORT users access to SUPER_ADMIN-only operations", async () => {
    await expect(requirePlatformAdmin("SUPER_ADMIN")).rejects.toThrow("redirect:/admin");
  });

  it("does not treat a tenant-session JWT as an admin session", async () => {
    mocks.jwtVerify.mockResolvedValue({ payload: { uid: "tenant-user", tid: "tenant-1" } });

    await expect(getPlatformAdmin()).resolves.toBeNull();
    expect(mocks.findUser).not.toHaveBeenCalled();
  });

  it("rejects admin sessions issued before the password was reset", async () => {
    mocks.findUser.mockResolvedValue({ id: "admin-1", name: "Admin", email: "admin@example.com", platformRole: "SUPPORT", sessionVersion: 1 });

    await expect(getPlatformAdmin()).resolves.toBeNull();
  });
});
