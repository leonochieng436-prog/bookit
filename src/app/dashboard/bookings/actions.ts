"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import { getSlots } from "@/lib/slots";
import { mins, zonedTime } from "@/lib/time";
import { cancelPendingBookingReminders, notifyBookingStatus, notifyNewBooking } from "@/lib/notifications";
import { assertBookingCapacity, SubscriptionLimitError } from "@/lib/subscription-entitlements";

const bookingStatus = z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"]);
const paymentStatus = z.enum(["NOT_REQUIRED", "UNPAID", "PAID", "REFUNDED"]);

export async function setBookingStatus(fd: FormData) {
  const { tid } = await requireTenant();
  const parsed = z.object({ id: z.string().min(1), status: bookingStatus }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) throw new Error("Invalid booking status update.");
  const current = await db.booking.findFirst({ where: { id: parsed.data.id, tenantId: tid }, select: { status: true } });
  if (!current) throw new Error("Booking not found in this business.");
  const updated = await db.booking.updateMany({ where: { id: parsed.data.id, tenantId: tid }, data: { status: parsed.data.status } });
  if (!updated.count) throw new Error("Booking not found in this business.");
  if (current.status !== parsed.data.status) {
    if (parsed.data.status === "CANCELLED" || parsed.data.status === "COMPLETED" || parsed.data.status === "NO_SHOW" || parsed.data.status === "RESCHEDULED") {
      try { await cancelPendingBookingReminders(parsed.data.id); }
      catch (error) { console.error("Could not cancel booking reminders", { bookingId: parsed.data.id, error }); }
    }
    try { await notifyBookingStatus(parsed.data.id); }
    catch (error) { console.error("Could not queue booking status notifications", { bookingId: parsed.data.id, error }); }
  }
  revalidatePath("/dashboard", "layout");
}

export async function updateBooking(_: { error?: string; ok?: boolean }, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  const { tid, role } = await requireTenant();
  const parsed = z.object({
    id: z.string().min(1),
    status: bookingStatus,
    paymentStatus,
    notes: z.string().trim().max(1000),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, ...data } = parsed.data;
  const current = await db.booking.findFirst({ where: { id, tenantId: tid }, select: { paymentStatus: true, status: true } });
  if (!current) return { error: "Booking not found." };
  if (role !== "OWNER" && current.paymentStatus !== data.paymentStatus) return { error: "Only an owner can update payment status." };
  const result = await db.booking.updateMany({ where: { id, tenantId: tid }, data });
  if (!result.count) return { error: "Booking not found." };
  if (current.status !== data.status) {
    if (data.status === "CANCELLED" || data.status === "COMPLETED" || data.status === "NO_SHOW" || data.status === "RESCHEDULED") {
      try { await cancelPendingBookingReminders(id); }
      catch (error) { console.error("Could not cancel booking reminders", { bookingId: id, error }); }
    }
    try { await notifyBookingStatus(id); }
    catch (error) { console.error("Could not queue booking status notifications", { bookingId: id, error }); }
  }
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/calendar");
  revalidatePath("/dashboard/payments");
  return { ok: true };
}

export async function rescheduleBooking(_: { error?: string; ok?: boolean }, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  const { tid, tenant } = await requireTenant();
  const parsed = z.object({
    id: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Choose a valid date and time." };
  const booking = await db.booking.findFirst({
    where: { id: parsed.data.id, tenantId: tid, status: { in: ["PENDING", "CONFIRMED"] } },
    include: { service: true },
  });
  if (!booking) return { error: "Only pending or confirmed bookings can be rescheduled." };
  const startsAt = zonedTime(parsed.data.date, mins(parsed.data.time), tenant.timezone);

  try {
    await db.$transaction(async (tx) => {
      const current = await tx.booking.findFirst({
        where: { id: booking.id, tenantId: tid, status: { in: ["PENDING", "CONFIRMED"] } },
        include: { service: true },
      });
      if (!current) throw new Error("BOOKING_CHANGED");
      const available = await getSlots(tenant, current.service, parsed.data.date, tx, current.id);
      if (!available.some((slot) => +slot === +startsAt)) throw new Error("SLOT_TAKEN");
      await tx.booking.update({
        where: { id: current.id },
        data: { startsAt, endsAt: new Date(+startsAt + current.service.durationMin * 60000) },
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof Error && error.message === "SLOT_TAKEN") return { error: "That time is unavailable. Choose another slot." };
    if (error instanceof Error && error.message === "BOOKING_CHANGED") return { error: "This booking changed while you were editing it. Refresh and try again." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "Another booking update happened at the same time. Refresh and try again." };
    throw error;
  }

  revalidatePath("/dashboard/bookings");
  revalidatePath(`/dashboard/bookings/${booking.id}`);
  revalidatePath("/dashboard/calendar");
  try {
    await cancelPendingBookingReminders(booking.id);
  } catch (error) {
    console.error("Could not cancel reminders for rescheduled booking", { bookingId: booking.id, error });
  }
  try {
    await notifyBookingStatus(booking.id);
  } catch (error) {
    console.error("Could not queue reschedule notifications", { bookingId: booking.id, error });
  }
  return { ok: true };
}

export async function createManualBooking(_: { error?: string; bookingId?: string }, fd: FormData): Promise<{ error?: string; bookingId?: string }> {
  const { tid, tenant } = await requireTenant();
  const parsed = z.object({
    customerId: z.string().min(1),
    serviceId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    notes: z.string().trim().max(1000).optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Choose a customer, service, date and available time." };

  const start = zonedTime(parsed.data.date, mins(parsed.data.time), tenant.timezone);
  try {
    const bookingId = await db.$transaction(async (tx) => {
      const [service, customer] = await Promise.all([
        tx.service.findFirst({ where: { id: parsed.data.serviceId, tenantId: tid, active: true } }),
        tx.customer.findFirst({ where: { id: parsed.data.customerId, tenantId: tid }, select: { id: true } }),
      ]);
      if (!service || !customer) throw new Error("INVALID_SELECTION");
      await assertBookingCapacity(tx, tid, tenant.timezone);
      const available = await getSlots(tenant, service, parsed.data.date, tx);
      if (!available.some((slot) => +slot === +start)) throw new Error("SLOT_TAKEN");
      const booking = await tx.booking.create({
        data: {
          tenantId: tid,
          serviceId: service.id,
          customerId: customer.id,
          startsAt: start,
          endsAt: new Date(+start + service.durationMin * 60000),
          status: "CONFIRMED",
          paymentStatus: "UNPAID",
          notes: parsed.data.notes || null,
        },
        select: { id: true },
      });
      return booking.id;
    }, { isolationLevel: "Serializable" });
    try { await notifyNewBooking(bookingId); }
    catch (error) { console.error("Could not queue booking notifications", { bookingId, error }); }
    revalidatePath("/dashboard/bookings");
    revalidatePath("/dashboard/calendar");
    return { bookingId };
  } catch (error) {
    if (error instanceof Error && error.message === "SLOT_TAKEN") return { error: "That time is unavailable. Choose another slot." };
    if (error instanceof Error && error.message === "INVALID_SELECTION") return { error: "The selected customer or service is no longer available." };
    if (error instanceof SubscriptionLimitError) return { error: "This plan has reached its monthly booking limit. Upgrade the plan to add more bookings." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "Another booking was created at the same time. Refresh and try again." };
    throw error;
  }
}
