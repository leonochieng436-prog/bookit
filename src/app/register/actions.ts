"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { RESERVED, slugify } from "@/lib/util";
import { getPlatformSettings } from "@/lib/platform-settings";
import { TRIAL_DAYS } from "@/lib/subscription-plans";
import { notifyAdminsOfNewRegistration } from "@/lib/platform-alerts";
const S = z.object({ name: z.string().trim().min(2).max(80), business: z.string().trim().min(2).max(80), email: z.string().trim().toLowerCase().email(), password: z.string().min(10, "Use at least 10 characters").max(100) });
export async function register(_: { error?: string }, fd: FormData) {
  const settings = await getPlatformSettings();
  if (!settings.registrationOpen) return { error: "Business registration is currently closed." };
  const p = S.safeParse(Object.fromEntries(fd)); if (!p.success) return { error: p.error.issues[0].message };
  if (await db.user.findUnique({ where: { email: p.data.email } })) return { error: "An account with that email already exists." };
  const base = slugify(p.data.business); let slug = RESERVED.includes(base) ? base + "-1" : base;
  for (let i = 2; await db.tenant.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;
  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
  const t = await db.tenant.create({
    data: {
      name: p.data.business,
      slug,
      timezone: settings.defaultTimezone,
      slotMinutes: settings.defaultSlotInterval,
      hours: { create: settings.defaultBusinessHours },
      subscription: {
        create: {
          plan: "STARTER",
          interval: "MONTHLY",
          status: "TRIAL",
          trialEndsAt,
        },
      },
      members: {
        create: {
          role: "OWNER",
          user: {
            create: {
              name: p.data.name,
              email: p.data.email,
              passwordHash: await bcrypt.hash(p.data.password, 12),
            },
          },
        },
      },
    },
    include: { members: true },
  });
  try {
    await notifyAdminsOfNewRegistration({
      tenantId: t.id,
      businessName: t.name,
      slug: t.slug,
      ownerName: p.data.name,
      ownerEmail: p.data.email,
    });
  } catch (error) {
    console.error("Could not send the platform registration alert", { tenantId: t.id, error });
  }
  await createSession({ uid: t.members[0].userId, tid: t.id }); redirect("/dashboard");
}
