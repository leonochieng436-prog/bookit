import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

export function createPasswordResetToken() {
  const token = randomBytes(32).toString("hex");
  return {
    token,
    tokenHash: hashPasswordResetToken(token),
  };
}

export function hashPasswordResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function consumeTenantPasswordReset(token: string, password: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const tokenHash = hashPasswordResetToken(token);
  const now = new Date();
  const reset = await db.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { members: { select: { id: true }, take: 1 } } } },
  });
  if (!reset || reset.expiresAt <= now || reset.user.members.length === 0) return false;

  const passwordHash = await bcrypt.hash(password, 12);
  return db.$transaction(async (transaction) => {
    const claimed = await transaction.passwordResetToken.deleteMany({
      where: { id: reset.id, expiresAt: { gt: now } },
    });
    if (claimed.count !== 1) return false;
    await transaction.user.update({
      where: { id: reset.userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    return true;
  });
}
