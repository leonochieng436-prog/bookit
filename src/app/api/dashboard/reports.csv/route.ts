import { NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, isDateString, inputDate, zonedTime } from "@/lib/time";

const MAX_REPORT_DAYS = 366;
const MAX_REPORT_BOOKINGS = 10000;

const csv = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const { tid, tenant } = await requireOwner();
  const params = request.nextUrl.searchParams;
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  if (!isDateString(from) || !isDateString(to) || to < from) {
    return new Response("Invalid report date range.", { status: 400 });
  }
  const daySpan = Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
  if (daySpan > MAX_REPORT_DAYS) {
    return new Response(`Report date range cannot exceed ${MAX_REPORT_DAYS} days.`, { status: 400 });
  }
  const bookings = await db.booking.findMany({
    where: { tenantId: tid, startsAt: { gte: zonedTime(from, 0, tenant.timezone), lt: zonedTime(addDays(to, 1), 0, tenant.timezone) } },
    include: { service: { select: { name: true, priceKes: true } }, customer: { select: { name: true, phone: true } } },
    orderBy: { startsAt: "asc" },
    take: MAX_REPORT_BOOKINGS + 1,
  });
  if (bookings.length > MAX_REPORT_BOOKINGS) {
    return new Response(`Report exceeds ${MAX_REPORT_BOOKINGS} bookings. Narrow the date range.`, { status: 413 });
  }
  const lines = [
    ["Date", "Time", "Customer", "Phone", "Service", "Booking status", "Manual payment status", "Listed price (KES)"].map(csv).join(","),
    ...bookings.map((booking) => [
      inputDate(booking.startsAt, tenant.timezone),
      new Intl.DateTimeFormat("en-GB", { timeZone: tenant.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(booking.startsAt),
      booking.customer.name,
      booking.customer.phone,
      booking.service.name,
      booking.status,
      booking.paymentStatus,
      String(booking.service.priceKes),
    ].map(csv).join(",")),
  ];
  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bookit-bookings-${from}-to-${to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
