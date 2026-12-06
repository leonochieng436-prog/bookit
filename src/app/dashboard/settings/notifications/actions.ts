"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOrCreateNotificationPreferences, normalizeWhatsAppNumber, queueTestNotification } from "@/lib/notifications";

type ActionState = { error?: string; ok?: boolean };

const isValidTimezone = (timezone: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
};

const settingsSchema = z.object({
  email: z.string().trim().email().or(z.literal("")),
  whatsapp: z.string().trim().max(40),
  timezone: z.string().refine(isValidTimezone, "Choose a valid timezone."),
  dailySummaryTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Choose a valid daily summary time."),
});

export async function saveNotificationSettings(_: ActionState, formData: FormData): Promise<ActionState> {
  const { tid, tenant } = await requireOwner();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your notification settings." };
  let whatsapp: string | null = null;
  try {
    whatsapp = parsed.data.whatsapp ? normalizeWhatsAppNumber(parsed.data.whatsapp) : null;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Enter a valid WhatsApp number." };
  }
  const checkbox = (key: string) => formData.get(key) === "on";
  await db.notificationPreference.upsert({
    where: { tenantId: tid },
    create: {
      tenantId: tid,
      email: parsed.data.email || null,
      whatsapp,
      timezone: parsed.data.timezone,
      dailySummaryTime: parsed.data.dailySummaryTime,
      includePending: checkbox("includePending"),
      dailySummaryEnabled: checkbox("dailySummaryEnabled"),
      emailBooking: checkbox("emailBooking"),
      whatsappBooking: checkbox("whatsappBooking"),
      emailReminder: checkbox("emailReminder"),
      whatsappReminder: checkbox("whatsappReminder"),
      emailDailySummary: checkbox("emailDailySummary"),
      whatsappDailySummary: checkbox("whatsappDailySummary"),
      emailStatusUpdates: checkbox("emailStatusUpdates"),
      whatsappStatusUpdates: checkbox("whatsappStatusUpdates"),
    },
    update: {
      email: parsed.data.email || null,
      whatsapp,
      timezone: parsed.data.timezone,
      dailySummaryTime: parsed.data.dailySummaryTime,
      includePending: checkbox("includePending"),
      dailySummaryEnabled: checkbox("dailySummaryEnabled"),
      emailBooking: checkbox("emailBooking"),
      whatsappBooking: checkbox("whatsappBooking"),
      emailReminder: checkbox("emailReminder"),
      whatsappReminder: checkbox("whatsappReminder"),
      emailDailySummary: checkbox("emailDailySummary"),
      whatsappDailySummary: checkbox("whatsappDailySummary"),
      emailStatusUpdates: checkbox("emailStatusUpdates"),
      whatsappStatusUpdates: checkbox("whatsappStatusUpdates"),
    },
  });
  revalidatePath("/dashboard/settings/notifications");
  revalidatePath("/dashboard/notifications");
  return { ok: true };
}

export async function sendTestNotification(_: ActionState, formData: FormData): Promise<ActionState> {
  const { tid, tenant } = await requireOwner();
  const channel = z.enum(["EMAIL", "WHATSAPP"]).safeParse(formData.get("channel"));
  if (!channel.success) return { error: "Choose an available notification channel." };
  const preferences = await getOrCreateNotificationPreferences(tenant);
  const recipient = channel.data === "EMAIL" ? preferences.email : preferences.whatsapp;
  if (!recipient) return { error: `Add a ${channel.data === "EMAIL" ? "notification email" : "WhatsApp number"} before sending a test.` };
  await queueTestNotification({ ...tenant, id: tid }, channel.data, recipient);
  revalidatePath("/dashboard/notifications");
  return { ok: true };
}
