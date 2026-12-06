import { BookingStatus } from "@prisma/client";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { isDateString } from "@/lib/time";
import { CalendarRange } from "lucide-react";

export const metadata = { title: "Bookings", robots: { index: false, follow: false } };
const FilterSchema = z.object({
  tenant: z.union([z.string().cuid(), z.literal("")]).optional(),
  status: z.union([z.nativeEnum(BookingStatus), z.literal("")]).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  page: z.coerce.number().int().min(1).max(100000).optional(),
}).strict();

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ tenant?: string; status?: string; from?: string; to?: string; page?: string }> }) {
  await requirePlatformAdmin();
  const parsed = FilterSchema.safeParse(await searchParams);
  if (!parsed.success) throw new Error("Invalid booking filters.");
  const params = parsed.data;
  const tenantId = params.tenant ?? "";
  const status = params.status || undefined;
  const from = params.from ?? "";
  const to = params.to ?? "";
  if (from && !isDateString(from) || to && !isDateString(to)) throw new Error("Invalid booking date filter.");
  if (from && to && to < from) throw new Error("The end date must not precede the start date.");
  const dateRange = from || to ? {
    ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
    ...(to ? { lt: new Date(new Date(`${to}T00:00:00.000Z`).getTime() + 86400000) } : {}),
  } : undefined;
  const page = params.page ?? 1;
  const where = { ...(tenantId ? { tenantId } : {}), ...(status ? { status } : {}), ...(dateRange ? { startsAt: dateRange } : {}) };
  const [bookings, total, tenants] = await Promise.all([
    db.booking.findMany({ where, orderBy: { startsAt: "desc" }, skip: (page - 1) * 25, take: 25, include: { tenant: { select: { id: true, name: true, timezone: true } }, service: { select: { name: true } } } }),
    db.booking.count({ where }),
    db.tenant.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / 25));
  return <div className="admin-page"><div className="admin-page-heading"><div><span className="admin-eyebrow">PLATFORM ACTIVITY</span><h1>Bookings</h1><p>Read-only booking data. Customer contact details stay private.</p></div><div className="admin-count-chip"><CalendarRange size={16} aria-hidden="true" />{total.toLocaleString()} records</div></div>
    <form className="admin-filter-bar admin-filter-wrap"><label className="sr-only" htmlFor="booking-tenant">Business</label><select id="booking-tenant" name="tenant" defaultValue={tenantId}><option value="">All businesses</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}</select><label className="sr-only" htmlFor="booking-status">Status</label><select id="booking-status" name="status" defaultValue={status ?? ""}><option value="">All statuses</option>{Object.values(BookingStatus).map((value) => <option key={value} value={value}>{value}</option>)}</select><label className="sr-only" htmlFor="booking-from">From</label><input id="booking-from" type="date" name="from" defaultValue={from} /><label className="sr-only" htmlFor="booking-to">To</label><input id="booking-to" type="date" name="to" defaultValue={to} /><button className="admin-primary-button">Apply filters</button></form>
    <div className="admin-table-frame"><table className="admin-table min-w-[850px] text-left text-sm"><thead><tr><th>Service</th><th>Business</th><th>Start time · local timezone</th><th>Status</th></tr></thead><tbody>{bookings.length ? bookings.map((booking) => <tr key={booking.id}><td className="admin-table-primary">{booking.service.name}</td><td>{booking.tenant.name}</td><td>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: booking.tenant.timezone }).format(booking.startsAt)} <span className="text-slate-500">({booking.tenant.timezone})</span></td><td><span className={`admin-status-pill admin-pill-booking-${booking.status.toLowerCase()}`}>{booking.status.replace("_", " ").toLowerCase()}</span></td></tr>) : <tr><td colSpan={4} className="admin-empty-cell">No bookings match these filters.</td></tr>}</tbody></table></div>
    <div className="admin-pagination"><span>Page <strong>{page}</strong> of {pages} · {total.toLocaleString()} bookings</span><div>{page > 1 && <a href={pageUrl(params, page - 1)}>Previous</a>}{page < pages && <a href={pageUrl(params, page + 1)}>Next</a>}</div></div>
  </div>;
}

function pageUrl(params: { tenant?: string; status?: string; from?: string; to?: string }, page: number) {
  const query = new URLSearchParams(Object.entries({ ...params, page: String(page) }).filter((entry): entry is [string, string] => !!entry[1]));
  return `/admin/bookings?${query}`;
}
