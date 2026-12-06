import { NextRequest, NextResponse } from "next/server";
import { requireTenant } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSlots } from "@/lib/slots";
import { fmtTime } from "@/lib/time";

export async function GET(request: NextRequest) {
  const { tid, tenant } = await requireTenant();
  const query = request.nextUrl.searchParams;
  const date = query.get("date") ?? "";
  const serviceId = query.get("service") ?? "";
  const bookingId = query.get("booking") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ slots: [] }, { status: 400 });

  const service = await db.service.findFirst({ where: { id: serviceId, tenantId: tid, active: true } });
  if (!service) return NextResponse.json({ slots: [] }, { status: 404 });
  if (bookingId) {
    const booking = await db.booking.findFirst({
      where: { id: bookingId, tenantId: tid, status: { in: ["PENDING", "CONFIRMED"] }, serviceId },
      select: { id: true },
    });
    if (!booking) return NextResponse.json({ slots: [] }, { status: 404 });
  }

  const slots = await getSlots(tenant, service, date, db, bookingId || undefined);
  return NextResponse.json({ slots: slots.map((slot) => ({ iso: slot.toISOString(), label: fmtTime(slot, tenant.timezone) })) }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
