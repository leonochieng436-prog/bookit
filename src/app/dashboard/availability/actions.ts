"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { isDateString, localClock, mins, zonedTime } from "@/lib/time";

type ActionState = { error?: string; ok?: boolean };

export async function saveHours(_: ActionState, fd: FormData): Promise<ActionState> {
  const { tid, tenant } = await requireOwner();
  const rows: { tenantId: string; dayOfWeek: number; startMinute: number; endMinute: number }[] = [];

  for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
    if (fd.get(`open_${dayOfWeek}`) !== "on") continue;
    const start = String(fd.get(`start_${dayOfWeek}`) ?? "");
    const end = String(fd.get(`end_${dayOfWeek}`) ?? "");
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(end)) {
      return { error: "Enter a valid opening and closing time for each open day." };
    }
    const startMinute = mins(start);
    const endMinute = mins(end);
    if (endMinute <= startMinute) return { error: "Closing time must be later than opening time." };
    rows.push({ tenantId: tid, dayOfWeek, startMinute, endMinute });
  }
  if (!rows.length) return { error: "Choose at least one open day." };

  try {
    await db.$transaction(async (tx) => {
      const activeBookings = await tx.booking.findMany({
        where: { tenantId: tid, status: { in: ["PENDING", "CONFIRMED"] }, endsAt: { gte: new Date() } },
        include: { service: { select: { bufferMin: true } } },
      });
      for (const booking of activeBookings) {
        const start = localClock(booking.startsAt, tenant.timezone);
        const end = localClock(new Date(+booking.endsAt + booking.service.bufferMin * 60000), tenant.timezone);
        const hours = rows.find((row) => row.dayOfWeek === start.dayOfWeek);
        if (start.date !== end.date || !hours || start.minute < hours.startMinute || end.minute > hours.endMinute) {
          throw new Error("HOURS_CONFLICT");
        }
      }
      await tx.businessHours.deleteMany({ where: { tenantId: tid } });
      await tx.businessHours.createMany({ data: rows });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof Error && error.message === "HOURS_CONFLICT") return { error: "These hours would place an existing pending or confirmed booking outside business hours. Keep those appointments covered or resolve them first." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "Availability changed while saving. Refresh and try again." };
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addBlock(_: ActionState, fd: FormData): Promise<ActionState> {
  const { tid, tenant } = await requireOwner();
  const parsed = z.object({
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/),
    end: z.string().regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/),
    reason: z.string().trim().max(100),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success || !isDateString(parsed.data.start.slice(0, 10)) || !isDateString(parsed.data.end.slice(0, 10))) {
    return { error: "Enter a valid start and end date and time." };
  }
  const startsAt = zonedTime(parsed.data.start.slice(0, 10), mins(parsed.data.start.slice(11, 16)), tenant.timezone);
  const endsAt = zonedTime(parsed.data.end.slice(0, 10), mins(parsed.data.end.slice(11, 16)), tenant.timezone);
  if (endsAt <= startsAt) return { error: "The blocked period must end after it starts." };
  if (startsAt <= new Date()) return { error: "Blocked time must start in the future." };

  try {
    await db.$transaction(async (tx) => {
      const bookings = await tx.booking.findMany({
        where: { tenantId: tid, status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { lt: endsAt }, endsAt: { gt: new Date(+startsAt - 240 * 60000) } },
        include: { service: { select: { bufferMin: true } } },
      });
      if (bookings.some((booking) => +booking.startsAt < +endsAt && +booking.endsAt + booking.service.bufferMin * 60000 > +startsAt)) {
        throw new Error("BOOKING_CONFLICT");
      }
      await tx.blockedTime.create({
        data: { tenantId: tid, startsAt, endsAt, reason: parsed.data.reason || null },
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof Error && error.message === "BOOKING_CONFLICT") return { error: "This period overlaps a pending or confirmed appointment. Resolve that booking before blocking the time." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "A booking changed while saving. Refresh and try again." };
    throw error;
  }
  revalidatePath("/dashboard/availability");
  return { ok: true };
}

export async function removeBlock(fd: FormData) {
  const { tid } = await requireOwner();
  const id = z.string().min(1).parse(fd.get("id"));
  await db.blockedTime.deleteMany({ where: { id, tenantId: tid } });
  revalidatePath("/dashboard/availability");
}
