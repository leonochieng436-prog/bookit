import { db } from "./db";
import { weekday, zonedTime } from "./time";
type T = { id: string; timezone: string; slotMinutes: number; minNoticeMinutes: number };
type S = { durationMin: number; bufferMin: number };
/** Availability = business hours - existing bookings (+buffer) - blocked time - past/too-soon times. */
export async function getSlots(t: T, s: S, dateStr: string, client: Pick<typeof db, "businessHours" | "booking" | "blockedTime"> = db, excludeBookingId?: string): Promise<Date[]> {
  const hours = await client.businessHours.findMany({ where: { tenantId: t.id, dayOfWeek: weekday(dateStr) } });
  if (!hours.length) return [];
  const dayStart = zonedTime(dateStr, 0, t.timezone), dayEnd = zonedTime(dateStr, 1440, t.timezone);
  const [bookings, blocks] = await Promise.all([
    client.booking.findMany({ where: { tenantId: t.id, ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}), status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { lt: dayEnd }, endsAt: { gt: new Date(+dayStart - 86400000) } }, include: { service: { select: { bufferMin: true } } } }),
    client.blockedTime.findMany({ where: { tenantId: t.id, startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } } }),
  ]);
  const busy: [number, number][] = [...bookings.map((b): [number, number] => [+b.startsAt, +b.endsAt + b.service.bufferMin * 60000]), ...blocks.map((b): [number, number] => [+b.startsAt, +b.endsAt])];
  const earliest = Date.now() + t.minNoticeMinutes * 60000, out: Date[] = [];
  for (const h of hours) for (let m = h.startMinute; m + s.durationMin + s.bufferMin <= h.endMinute; m += t.slotMinutes) {
    const start = zonedTime(dateStr, m, t.timezone), a = +start, b = a + (s.durationMin + s.bufferMin) * 60000;
    if (a < earliest || busy.some(([x, y]) => a < y && b > x)) continue;
    out.push(start);
  }
  return out;
}
