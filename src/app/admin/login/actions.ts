"use server";

import bcrypt from "bcryptjs";
import { headers, cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminSession, createAuditLog, ADMIN_COOKIE } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { notifyAdminsOfAdminLockout } from "@/lib/platform-alerts";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});
const windowMs = 15 * 60 * 1000;
const limit = 30;
const attempts = new Map<string, { count: number; resetAt: number }>();

export async function adminLogin(_: { error?: string }, formData: FormData) {
  const parsed = LoginSchema.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 254);
  const headerList = await headers();
  const ip = headerList.get("x-real-ip")?.slice(0, 64) ?? null;
  const now = Date.now();
  const rateKey = ip ?? "unknown";
  const current = attempts.get(rateKey);
  const rate = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current;
  rate.count += 1;
  attempts.set(rateKey, rate);
  const user = email ? await db.user.findUnique({ where: { email } }) : null;

  if (!parsed.success || rate.count > limit) {
    await createAuditLog({
      actorId: user?.id,
      action: "ADMIN_LOGIN_FAILED",
      entity: "User",
      entityId: user?.id,
      ip,
      metadata: { email, reason: rate.count > limit ? "rate_limited" : "invalid_input" },
    });
    return { error: "Invalid email or password." };
  }

  const accountLocked = user?.lockedUntil && user.lockedUntil > new Date();
  const validPassword = user && !accountLocked ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;
  if (!user || !validPassword || !["SUPER_ADMIN", "SUPPORT"].includes(user.platformRole)) {
    let lockoutAlert: { email: string; role: string; ip: string | null; lockedUntil: Date } | null = null;
    if (user && !accountLocked) {
      const failedAttempts = user.failedAttempts + 1;
      const lockedUntil = failedAttempts >= 5 ? new Date(now + windowMs) : null;
      await db.user.update({
        where: { id: user.id },
        data: {
          failedAttempts,
          lockedUntil,
        },
      });
      if (failedAttempts === 5 && user.platformRole !== "NONE" && lockedUntil) {
        lockoutAlert = { email: user.email, role: user.platformRole, ip, lockedUntil };
      }
    }
    await createAuditLog({
      actorId: user?.id,
      action: "ADMIN_LOGIN_FAILED",
      entity: "User",
      entityId: user?.id,
      ip,
      metadata: { email, reason: accountLocked ? "locked" : "invalid_credentials_or_role" },
    });
    if (lockoutAlert && user) {
      try {
        await notifyAdminsOfAdminLockout(lockoutAlert);
      } catch (error) {
        console.error("Could not send the platform admin lockout alert", { userId: user.id, error });
      }
    }
    return { error: "Invalid email or password." };
  }

  await db.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lockedUntil: null } });
  await createAuditLog({ actorId: user.id, action: "ADMIN_LOGIN_SUCCEEDED", entity: "User", entityId: user.id, ip });
  await createAdminSession(user.id);
  redirect("/admin");
}

export async function adminLogout() {
  const { requirePlatformAdmin } = await import("@/lib/admin-auth");
  await requirePlatformAdmin();
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}
