"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { consumeTenantPasswordReset } from "@/lib/password-reset";

const ResetSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(10, "Use at least 10 characters.").max(100),
  confirmPassword: z.string().min(1),
}).refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "The passwords do not match.",
});
const windowMs = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string) {
  const now = Date.now();
  const current = attempts.get(ip);
  if (!current || current.resetAt <= now) {
    attempts.set(ip, { count: 1, resetAt: now + windowMs });
    return false;
  }
  current.count += 1;
  return current.count > 10;
}

export async function resetPassword(_: { error?: string; message?: string }, formData: FormData) {
  const ip = (await headers()).get("x-real-ip")?.slice(0, 64) ?? "unknown";
  if (isRateLimited(ip)) return { error: "Too many attempts. Please wait and try again." };
  const parsed = ResetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };

  const { token, password } = parsed.data;
  const reset = await consumeTenantPasswordReset(token, password);
  if (!reset) return { error: "This reset link is invalid or expired. Request a new one." };
  return { message: "Your password has been updated. Sign in with your new password." };
}
