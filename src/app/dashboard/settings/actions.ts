"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTenant } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  currentPassword: z.string(),
  newPassword: z.string().max(100),
  confirmPassword: z.string().max(100),
});

export async function saveAccount(_: { error?: string; ok?: boolean }, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  const { uid } = await requireTenant();
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, currentPassword, newPassword, confirmPassword } = parsed.data;
  const user = await db.user.findUnique({ where: { id: uid }, select: { passwordHash: true } });
  if (!user) return { error: "Account not found. Sign in again and retry." };
  if (newPassword || confirmPassword) {
    if (newPassword.length < 10) return { error: "New password must contain at least 10 characters." };
    if (newPassword !== confirmPassword) return { error: "New password and confirmation do not match." };
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) return { error: "Current password is incorrect." };
  }
  try {
    await db.user.update({
      where: { id: uid },
      data: { name, email, ...(newPassword ? { passwordHash: await bcrypt.hash(newPassword, 12) } : {}) },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: "An account with that email already exists." };
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
