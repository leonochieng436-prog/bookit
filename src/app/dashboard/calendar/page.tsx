import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import { addDays, isDateString, todayStr, weekday, zonedTime } from "@/lib/time";
import CalendarWorkspace from "./CalendarWorkspace";

type View = "day" | "week" | "month";
const nextMonth = (date: string, delta: number) => {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + delta, 1, 12)).toISOString().slice(0, 10);
};
const weekStart = (date: string) => addDays(date, -((weekday(date) + 6) % 7));

export default async function Calendar({ searchParams }: { searchParams: Promise<{ date?: string; view?: string; serviceId?: string; customerId?: string; q?: string; status?: string; startDate?: string; endDate?: string }> }) {
  const { tid, tenant, role } = await requireTenant();
  const params = await searchParams;
  const selectedView: View = params.view === "day" || params.view === "month" ? params.view : "week";
  const selectedDate = params.date && isDateString(params.date) ? params.date : todayStr(tenant.timezone);
  const [services, customers] = await Promise.all([
    db.service.findMany({ where: { tenantId: tid }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.customer.findMany({ where: { tenantId: tid }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const serviceId = services.some((service) => service.id === params.serviceId) ? (params.serviceId ?? "") : "";
  const customerId = customers.some((customer) => customer.id === params.customerId) ? (params.customerId ?? "") : "";
  const query = params.q?.trim().slice(0, 100) ?? "";
  const status = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"].includes(params.status ?? "") ? params.status : undefined;
  const startDate = params.startDate && isDateString(params.startDate) ? params.startDate : "";
  const endDate = params.endDate && isDateString(params.endDate) ? params.endDate : "";

  let firstDate = selectedDate;
  let days = 1;
  if (selectedView === "week") {
    firstDate = weekStart(selectedDate);
    days = 7;
  } else if (selectedView === "month") {
    firstDate = `${selectedDate.slice(0, 7)}-01`;
    days = new Date(Date.UTC(Number(firstDate.slice(0, 4)), Number(firstDate.slice(5, 7)), 0)).getUTCDate();
  }
  const lastDate = endDate && isDateString(endDate) ? addDays(endDate, 1) : addDays(firstDate, days);
  const rangeFirstDate = startDate || firstDate;
  const rows = await db.booking.findMany({
    where: {
      tenantId: tid,
      startsAt: { gte: zonedTime(rangeFirstDate, 0, tenant.timezone), lt: zonedTime(lastDate, 0, tenant.timezone) },
      ...(serviceId ? { serviceId } : {}),
      ...(customerId ? { customerId } : {}),
      ...(status ? { status: status as any } : {}),
      ...(query ? { OR: [
        { customer: { is: { name: { contains: query, mode: "insensitive" } } } },
        { customer: { is: { phone: { contains: query } } } },
        { customer: { is: { email: { contains: query, mode: "insensitive" } } } },
        { service: { is: { name: { contains: query, mode: "insensitive" } } } },
        { id: { contains: query, mode: "insensitive" } },
      ] } : {}),
    },
    include: { service: { select: { id: true, name: true, durationMin: true, priceKes: true } }, customer: { select: { id: true, name: true, phone: true, email: true } } },
    orderBy: { startsAt: "asc" },
    take: 500,
  });
  const miniMonth = `${selectedDate.slice(0, 7)}-01`;
  const miniMonthEnd = addDays(nextMonth(miniMonth, 1), 0);
  const monthRows = await db.booking.findMany({
    where: { tenantId: tid, startsAt: { gte: zonedTime(miniMonth, 0, tenant.timezone), lt: zonedTime(miniMonthEnd, 0, tenant.timezone) } },
    include: { service: { select: { id: true, name: true, durationMin: true, priceKes: true } }, customer: { select: { id: true, name: true, phone: true, email: true } } },
    orderBy: { startsAt: "asc" },
  });

  const previous = selectedView === "month" ? nextMonth(firstDate, -1) : addDays(firstDate, -days);
  const next = selectedView === "month" ? nextMonth(firstDate, 1) : addDays(firstDate, days);
  const label = selectedView === "month" ? new Intl.DateTimeFormat("en", { timeZone: tenant.timezone, month: "long", year: "numeric" }).format(zonedTime(firstDate, 720, tenant.timezone)) : `${firstDate} – ${addDays(lastDate, -1)}`;
  const serialize = (booking: typeof rows[number]) => ({
    ...booking,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
  });

  return <CalendarWorkspace
    role={role}
    timezone={tenant.timezone}
    tenantTimezone={tenant.timezone}
    today={todayStr(tenant.timezone)}
    selectedDate={selectedDate}
    selectedView={selectedView}
    label={label}
    previous={previous}
    next={next}
    query={query}
    status={status ?? ""}
    serviceId={serviceId}
    customerId={customerId}
    startDate={startDate}
    endDate={endDate}
    services={services}
    customers={customers}
    bookings={rows.map(serialize)}
    monthBookings={monthRows.map(serialize)}
  />;
}
