"use server";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSlots } from "@/lib/slots";
import { phone } from "@/lib/util";
import { fmtDate, fmtTime, isDateString } from "@/lib/time";
import { notifyNewBooking } from "@/lib/notifications";
import { createWhatsAppLink } from "@/lib/whatsapp";
import { assertBookingCapacity, SubscriptionLimitError } from "@/lib/subscription-entitlements";
const S = z.object({ slug: z.string().min(1).max(40), serviceId: z.string().cuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), start: z.string().datetime(), name: z.string().trim().min(2).max(100), phone, email: z.string().trim().email().optional().or(z.literal("")), notes: z.string().trim().max(500).optional(), confirmationMethod: z.enum(["booking", "whatsapp"]).optional() });
export async function createBooking(_: { error?: string }, fd: FormData) {
  if (fd.get("website")) return { error: "Something went wrong." }; // honeypot
  const p = S.safeParse(Object.fromEntries(fd)); if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  if (!isDateString(d.date)) return { error: "Choose a valid date." };
  const tenant = await db.tenant.findUnique({ where: { slug: d.slug } }); if (!tenant) return { error: "Business not found." };
  if (tenant.status === "SUSPENDED") return { error: "This business is not accepting bookings right now." };
  const service = await db.service.findFirst({ where: { id: d.serviceId, tenantId: tenant.id, active: true } }); if (!service) return { error: "Service not available." };
  const startsAt = new Date(d.start);
  const whatsappUrl = d.confirmationMethod === "whatsapp"
    ? createWhatsAppLink(tenant.whatsapp ?? "", `Hello ${tenant.name}, I have just booked an appointment through your booking page.\nName: ${d.name}\nPhone: ${d.phone}\nService: ${service.name}\nDate: ${fmtDate(startsAt, tenant.timezone)}\nTime: ${fmtTime(startsAt, tenant.timezone)}\nBooking status: ${tenant.autoConfirm ? "Confirmed" : "Awaiting confirmation"}.`)
    : null;
  if (d.confirmationMethod === "whatsapp" && !whatsappUrl) return { error: "WhatsApp booking is unavailable. Please use the regular booking option." };
  let id: string;
  try {
    id = (await db.$transaction(async (tx) => {
      const currentTenant = await tx.tenant.findUnique({ where: { id: tenant.id }, select: { status: true, timezone: true } });
      if (!currentTenant || currentTenant.status === "SUSPENDED") throw new Error("SUSPENDED");
      await assertBookingCapacity(tx, tenant.id, currentTenant.timezone);
      // Re-check availability inside a serializable transaction so two customers cannot take the same slot.
      if (!(await getSlots(tenant, service, d.date, tx)).some((s) => +s === +startsAt)) throw new Error("TAKEN");
      const customer = await tx.customer.upsert({ where: { tenantId_phone: { tenantId: tenant.id, phone: d.phone } }, update: { name: d.name, email: d.email || undefined }, create: { tenantId: tenant.id, name: d.name, phone: d.phone, email: d.email || null } });
      return tx.booking.create({ data: { tenantId: tenant.id, serviceId: service.id, customerId: customer.id, startsAt, endsAt: new Date(+startsAt + service.durationMin * 60000), notes: d.notes || null, status: tenant.autoConfirm ? "CONFIRMED" : "PENDING" } });
    }, { isolationLevel: "Serializable" })).id;
  } catch (error) {
    if (error instanceof Error && error.message === "SUSPENDED") return { error: "This business is not accepting bookings right now." };
    if (error instanceof SubscriptionLimitError) return { error: "This business has reached its monthly booking limit. Contact them to arrange an appointment." };
    if (error instanceof Error && error.message === "TAKEN") return { error: "Sorry, that time was just taken. Please pick another." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "Another booking was made at the same time. Please choose another slot." };
    throw error;
  }
  try {
    await notifyNewBooking(id);
  } catch (error) {
    console.error("Could not queue booking notifications", { bookingId: id, error });
  }
  redirect(whatsappUrl ?? `/${tenant.slug}/booked/${id}`);
}
