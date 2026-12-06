import Link from "next/link";
import { BarChart3, Download, UsersRound } from "lucide-react";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { addDays, fmtDate, inputDate, isDateString, zonedTime } from "@/lib/time";

const STATUS_LIST = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"] as const;
const MAX_REPORT_DAYS = 366;
const MAX_REPORT_BOOKINGS = 10000;

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { tid, tenant } = await requireOwner();
  const params = await searchParams;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tenant.timezone }).format(new Date());
  const from = params.from && isDateString(params.from) ? params.from : addDays(today, -29);
  const to = params.to && isDateString(params.to) && params.to >= from ? params.to : from <= today ? today : from;
  const daySpan = Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
  const rangeTooWide = daySpan > MAX_REPORT_DAYS;
  const start = zonedTime(from, 0, tenant.timezone);
  const end = zonedTime(addDays(to, 1), 0, tenant.timezone);
  const bookingsQuery = rangeTooWide ? Promise.resolve([]) : db.booking.findMany({
    where: { tenantId: tid, startsAt: { gte: start, lt: end } },
    include: { service: { select: { id: true, name: true } }, customer: { select: { id: true } } },
    orderBy: { startsAt: "asc" },
    take: MAX_REPORT_BOOKINGS + 1,
  });
  const [bookings, customers] = await Promise.all([
    bookingsQuery,
    rangeTooWide ? Promise.resolve(0) : db.customer.count({ where: { tenantId: tid, createdAt: { gte: start, lt: end } } }),
  ]);
  const isTruncated = bookings.length > MAX_REPORT_BOOKINGS;
  const displayedBookings = bookings.slice(0, MAX_REPORT_BOOKINGS);

  const byStatus = new Map<string, number>();
  const byService = new Map<string, number>();
  const byDay = new Map<string, number>();
  for (const booking of displayedBookings) {
    byStatus.set(booking.status, (byStatus.get(booking.status) ?? 0) + 1);
    byService.set(booking.service.name, (byService.get(booking.service.name) ?? 0) + 1);
    const day = inputDate(booking.startsAt, tenant.timezone);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  const popularServices = [...byService].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const step = daySpan > 60 ? 7 : 1;
  const trend = [];
  for (let offset = 0; !rangeTooWide && offset < daySpan; offset += step) {
    const bucketStart = addDays(from, offset);
    const bucketEnd = addDays(from, Math.min(daySpan, offset + step));
    let count = 0;
    for (let day = bucketStart; day < bucketEnd; day = addDays(day, 1)) count += byDay.get(day) ?? 0;
    trend.push({ label: step === 1 ? fmtDate(zonedTime(bucketStart, 720, tenant.timezone), tenant.timezone) : bucketStart.slice(5), count });
  }
  const maxTrend = Math.max(1, ...trend.map((item) => item.count));
  const exportUrl = `/api/dashboard/reports.csv?from=${from}&to=${to}`;

  return <div className="tenant-management-page tenant-reports-page">
    <header className="tenant-management-header">
      <div><p className="tenant-management-eyebrow">Analytics</p><h1>Reports</h1><p>Booking and customer activity for {tenant.name}. Counts are not revenue.</p></div>
      <span className="tenant-management-header-icon"><BarChart3 size={20} /></span>
    </header>
    <form method="get" className="tenant-report-filters">
      <label>From<input type="date" name="from" defaultValue={from} className="form-control mt-1" /></label>
      <label>To<input type="date" name="to" defaultValue={to} className="form-control mt-1" /></label>
      <button className="button-primary">Apply</button>
      {rangeTooWide ? <span className="tenant-report-filter-note">Shorten the date range to export.</span> : <Link href={exportUrl} className="tenant-export-button"><Download size={14} /> Export CSV</Link>}
    </form>
    {rangeTooWide && <p role="alert" className="tenant-settings-message is-error">Choose a date range of {MAX_REPORT_DAYS} days or less.</p>}
    <div className="tenant-report-summary">
      <article><span><BarChart3 size={17} /></span><div><p>Total bookings</p><strong>{rangeTooWide ? "—" : displayedBookings.length}</strong><small>{from} to {to}</small></div></article>
      <article><span><UsersRound size={17} /></span><div><p>New customers</p><strong>{rangeTooWide ? "—" : customers}</strong><small>Created during this period</small></div></article>
    </div>
    {!rangeTooWide && <div className="tenant-report-grid">
      <section className="tenant-management-panel tenant-report-trend-panel"><div className="tenant-panel-heading"><div><p>Activity</p><h2>Booking trend</h2></div><span>{step === 1 ? "By day" : "By week"}</span></div>
        <div className="reports-trend mt-4" role="img" aria-label="Bar chart showing booking counts over time">
          {trend.map((item, index) => <div key={`${item.label}-${index}`} className="reports-trend-item" title={`${item.label}: ${item.count} bookings`}>
            <span className="reports-trend-bar" style={{ height: `${Math.max(4, item.count / maxTrend * 70)}%` }} />
            <span>{item.label}</span>
          </div>)}
        </div>
      </section>
      <section className="tenant-management-panel"><div className="tenant-panel-heading"><div><p>Distribution</p><h2>Booking status</h2></div></div><ul className="tenant-status-table">{STATUS_LIST.map((status) => <li key={status}><span>{status.replace("_", " ")}</span><strong>{byStatus.get(status) ?? 0}</strong></li>)}</ul></section>
      <section className="tenant-management-panel"><div className="tenant-panel-heading"><div><p>Performance</p><h2>Popular services</h2></div></div>{popularServices.length ? <ol className="tenant-popular-services">{popularServices.map(([name, count]) => <li key={name}><span>{name}</span><strong>{count}</strong></li>)}</ol> : <p className="tenant-empty-text">No bookings in this period.</p>}</section>
    </div>}
    {isTruncated && <p className="mt-3 text-sm text-muted">Report limited to the first {MAX_REPORT_BOOKINGS} bookings. Narrow the date range for complete results.</p>}
  </div>;
}
