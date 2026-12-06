import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findResetToken: vi.fn(),
  deleteResetToken: vi.fn(),
  updateUser: vi.fn(),
  transaction: vi.fn(),
  hashPassword: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    passwordResetToken: { findUnique: mocks.findResetToken },
    $transaction: mocks.transaction,
  },
}));

vi.mock("bcryptjs", () => ({ default: { hash: mocks.hashPassword } }));

import { consumeTenantPasswordReset, createPasswordResetToken, hashPasswordResetToken } from "../src/lib/password-reset";

describe("tenant password reset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hashPassword.mockResolvedValue("hashed-new-password");
    mocks.deleteResetToken.mockResolvedValue({ count: 1 });
    mocks.updateUser.mockResolvedValue({});
    mocks.transaction.mockImplementation((work: (tx: unknown) => Promise<boolean>) => work({
      passwordResetToken: { deleteMany: mocks.deleteResetToken },
      user: { update: mocks.updateUser },
    }));
    mocks.findResetToken.mockResolvedValue({
      id: "reset-1",
      userId: "user-1",
      expiresAt: new Date(Date.now() + 60_000),
      user: { members: [{ id: "member-1" }] },
    });
  });

  it("creates a random 256-bit token and stores only its SHA-256 digest", () => {
    const first = createPasswordResetToken();
    const second = createPasswordResetToken();

    expect(first.token).toMatch(/^[a-f0-9]{64}$/);
    expect(first.token).not.toBe(second.token);
    expect(first.tokenHash).toBe(hashPasswordResetToken(first.token));
    expect(first.tokenHash).not.toBe(first.token);
  });

  it("changes the password and increments the session version after claiming a valid token", async () => {
    await expect(consumeTenantPasswordReset("a".repeat(64), "a-new-password")).resolves.toBe(true);

    expect(mocks.deleteResetToken).toHaveBeenCalledWith({
      where: { id: "reset-1", expiresAt: { gt: expect.any(Date) } },
    });
    expect(mocks.updateUser).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { passwordHash: "hashed-new-password", sessionVersion: { increment: 1 } },
    });
  });

  it("does not update the password if another request already consumed the token", async () => {
    mocks.deleteResetToken.mockResolvedValue({ count: 0 });

    await expect(consumeTenantPasswordReset("a".repeat(64), "a-new-password")).resolves.toBe(false);
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("rejects malformed, expired, and non-tenant reset tokens", async () => {
    await expect(consumeTenantPasswordReset("invalid", "a-new-password")).resolves.toBe(false);
    expect(mocks.findResetToken).not.toHaveBeenCalled();

    mocks.findResetToken.mockResolvedValueOnce({
      id: "expired",
      userId: "user-1",
      expiresAt: new Date(Date.now() - 1000),
      user: { members: [{ id: "member-1" }] },
    });
    await expect(consumeTenantPasswordReset("b".repeat(64), "a-new-password")).resolves.toBe(false);

    mocks.findResetToken.mockResolvedValueOnce({
      id: "non-tenant",
      userId: "user-1",
      expiresAt: new Date(Date.now() + 60_000),
      user: { members: [] },
    });
    await expect(consumeTenantPasswordReset("c".repeat(64), "a-new-password")).resolves.toBe(false);
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
});
