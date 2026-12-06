"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendTenantPasswordResetEmail } from "@/lib/notifications";
import { createPasswordResetToken } from "@/lib/password-reset";

const RequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});
const windowMs = 15 * 60 * 1000;
const limiters = new Map<string, { count: number; resetAt: number }>();
const genericMessage = "If that address is linked to a tenant account, we’ll email a reset link shortly.";

function isRateLimited(key: string, limit: number) {
  const now = Date.now();
  const current = limiters.get(key);
  if (!current || current.resetAt <= now) {
    limiters.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  current.count += 1;
  return current.count > limit;
}

export async function requestPasswordReset(_: { message?: string }, formData: FormData) {
  const parsed = RequestSchema.safeParse(Object.fromEntries(formData));
  const ip = (await headers()).get("x-real-ip")?.slice(0, 64) ?? "unknown";
  const email = parsed.success ? parsed.data.email : "";
  const emailKey = createHash("sha256").update(email).digest("hex");
  if (isRateLimited(`ip:${ip}`, 10) || isRateLimited(`email:${emailKey}`, 3) || !parsed.success) {
    return { message: genericMessage };
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, members: { select: { id: true }, take: 1 } },
  });
  if (!user || user.members.length === 0) return { message: genericMessage };

  const { token, tokenHash } = createPasswordResetToken();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await db.passwordResetToken.upsert({
    where: { userId: user.id },
    create: { userId: user.id, tokenHash, expiresAt },
    update: { tokenHash, expiresAt, createdAt: new Date() },
  });

  try {
    await sendTenantPasswordResetEmail(user.email, token);
  } catch (error) {
    console.error("Could not send tenant password reset email", { userId: user.id, error });
  }
  return { message: genericMessage };
}
