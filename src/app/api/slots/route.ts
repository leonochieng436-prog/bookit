import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSlots } from "@/lib/slots";
import { fmtTime } from "@/lib/time";
import { z } from "zod";
import { getBookingCapacity } from "@/lib/subscription-entitlements";
import { hasReachedPlanLimit } from "@/lib/subscription-plans";

const SlotQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slug: z.string().min(1).max(40),
  service: z.string().cuid(),
});

export async function GET(req: NextRequest) {
  const parsed = SlotQuery.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ slots: [] }, { status: 400 });
  const { date, slug, service: serviceId } = parsed.data;
  const tenant = await db.tenant.findUnique({ where: { slug } }); if (!tenant) return NextResponse.json({ slots: [] }, { status: 404 });
  if (tenant.status === "SUSPENDED") return NextResponse.json({ slots: [], error: "This business is not accepting bookings right now." }, { status: 403 });
  const service = await db.service.findFirst({ where: { id: serviceId, tenantId: tenant.id, active: true } }); if (!service) return NextResponse.json({ slots: [] }, { status: 404 });
  const capacity = await getBookingCapacity(db, tenant.id, tenant.timezone);
  if (capacity && hasReachedPlanLimit(capacity.used, capacity.limit)) {
    return NextResponse.json({ slots: [], bookingLimitReached: true });
  }
  const slots = await getSlots(tenant, service, date);
  return NextResponse.json({ slots: slots.map((s) => ({ iso: s.toISOString(), label: fmtTime(s, tenant.timezone) })) });
}
