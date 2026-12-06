import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarCheck2,
  Clock3,
  Download,
  Share2,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import { resolveDateRange } from "@/lib/date-range";
import { addDays, fmtDate, fmtTime, todayStr, zonedTime } from "@/lib/time";
import { input } from "@/lib/util";

const BOOKING_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"] as const;

export default async function Overview({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const { tid, tenant } = await requireTenant();
  const params = await searchParams;
  const range = resolveDateRange(params.period, params.from, params.to, tenant.timezone);
  const today = todayStr(tenant.timezone);
  const [statusCounts, todayBookings, upcoming, customerCount, serviceCount, recentBookings, serviceCounts] = await Promise.all([
    db.booking.groupBy({
      by: ["status"],
      where: { tenantId: tid, startsAt: { gte: range.start, lt: range.end } },
      _count: { _all: true },
    }),
    db.booking.findMany({
      where: { tenantId: tid, status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { gte: zonedTime(today, 0, tenant.timezone), lt: zonedTime(addDays(today, 1), 0, tenant.timezone) } },
      orderBy: { startsAt: "asc" },
      include: { service: { select: { name: true } }, customer: { select: { name: true } } },
      take: 10,
    }),
    db.booking.count({ where: { tenantId: tid, status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { gte: new Date() } } }),
    db.customer.count({ where: { tenantId: tid } }),
    db.service.count({ where: { tenantId: tid, active: true } }),
    db.booking.findMany({
      where: { tenantId: tid, startsAt: { gte: range.start, lt: range.end } },
      orderBy: { createdAt: "desc" },
      include: { service: { select: { name: true } }, customer: { select: { name: true } } },
      take: 8,
    }),
    db.booking.groupBy({
      by: ["serviceId"],
      where: { tenantId: tid, startsAt: { gte: range.start, lt: range.end } },
      _count: { _all: true },
      orderBy: { _count: { serviceId: "desc" } },
      take: 5,
    }),
  ]);
  const countFor = (status: typeof BOOKING_STATUSES[number]) => statusCounts.find((row) => row.status === status)?._count._all ?? 0;
  const popularServices = await db.service.findMany({
    where: { tenantId: tid, id: { in: serviceCounts.map((row) => row.serviceId) } },
    select: { id: true, name: true },
  });
  const popular = serviceCounts.map((row) => ({ name: popularServices.find((service) => service.id === row.serviceId)?.name ?? "Archived service", count: row._count._all }));
  const totalBookings = statusCounts.reduce((total, row) => total + row._count._all, 0);
  const maxStatusCount = Math.max(1, ...BOOKING_STATUSES.map(countFor));
  const link = `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/${tenant.slug}`;
  const qr = await QRCode.toDataURL(link, { margin: 1, width: 240 });

  return <div className="dashboard-overview">
    <header className="dashboard-page-header">
      <div>
        <p className="dashboard-eyebrow">Business overview</p>
        <h1>{tenant.name}</h1>
        <p className="dashboard-header-meta">{tenant.timezone} · {fmtDate(new Date(), tenant.timezone)}</p>
      </div>
      <Link href="/dashboard/bookings/new" className="button-primary dashboard-create-button">
        <CalendarCheck2 size={17} />
        Create booking
      </Link>
    </header>

    <form method="get" className="dashboard-period-bar">
      <label>Date range<select name="period" defaultValue={range.period}>
        <option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7days">Last 7 days</option><option value="30days">Last 30 days</option><option value="month">This month</option><option value="custom">Custom range</option>
      </select></label>
      {range.period === "custom" && <>
        <label>From<input type="date" name="from" defaultValue={params.from ?? range.from} /></label>
        <label>To<input type="date" name="to" defaultValue={params.to ?? range.to} /></label>
      </>}
      <button className="button-primary">Apply</button>
      <span className="dashboard-period-copy">{fmtDate(range.start, tenant.timezone)} – {fmtDate(new Date(+range.end - 1), tenant.timezone)}</span>
    </form>

    <section aria-label="Key totals" className="dashboard-key-grid">
      <article className="dashboard-stat-card">
        <div className="dashboard-stat-top"><span className="dashboard-stat-icon"><CalendarCheck2 size={18} /></span><span className="dashboard-stat-trend"><TrendingUp size={13} /> Selected period</span></div>
        <p>Total bookings</p><p className="dashboard-stat-value">{totalBookings}</p>
      </article>
      <article className="dashboard-stat-card">
        <div className="dashboard-stat-top"><span className="dashboard-stat-icon"><Clock3 size={18} /></span></div>
        <p>Upcoming appointments</p><p className="dashboard-stat-value">{upcoming}</p>
      </article>
      <article className="dashboard-stat-card">
        <div className="dashboard-stat-top"><span className="dashboard-stat-icon"><UsersRound size={18} /></span></div>
        <p>Customers</p><p className="dashboard-stat-value">{customerCount}</p>
      </article>
      <article className="dashboard-stat-card">
        <div className="dashboard-stat-top"><span className="dashboard-stat-icon"><BriefcaseBusiness size={18} /></span></div>
        <p>Active services</p><p className="dashboard-stat-value">{serviceCount}</p>
      </article>
    </section>

    <div className="dashboard-insight-grid">
      <section className="dashboard-panel dashboard-status-panel">
        <div className="dashboard-panel-header">
          <div><p className="dashboard-panel-kicker">Selected period</p><h2>Booking status</h2></div>
          <Link href="/dashboard/bookings" className="dashboard-panel-link">View all <ArrowRight size={14} /></Link>
        </div>
        <div className="dashboard-status-list">
          {BOOKING_STATUSES.map((status) => <div key={status} className="dashboard-status-row">
            <div><span className={`dashboard-status-dot status-${status.toLowerCase()}`} /><span>{status.replace("_", " ")}</span></div>
            <div className="dashboard-status-track"><span style={{ width: `${countFor(status) / maxStatusCount * 100}%` }} /></div>
            <strong>{countFor(status)}</strong>
          </div>)}
        </div>
      </section>
      <section className="dashboard-panel dashboard-popular-panel">
        <div className="dashboard-panel-header">
          <div><p className="dashboard-panel-kicker">Performance</p><h2>Popular services</h2></div>
        </div>
        {popular.length ? <ol className="dashboard-popular-list">{popular.map(({ name, count }, index) => <li key={name}>
          <span className="dashboard-popular-rank">{String(index + 1).padStart(2, "0")}</span><span className="dashboard-popular-name">{name}</span><strong>{count}</strong>
        </li>)}</ol> : <p className="dashboard-empty-inline">No bookings in this period.</p>}
      </section>
    </div>

    <div className="dashboard-lists-grid">
      <section className="dashboard-panel">
        <div className="dashboard-panel-header"><div><p className="dashboard-panel-kicker">Schedule</p><h2>Today&apos;s appointments</h2></div><Link href="/dashboard/calendar" className="dashboard-panel-link">Calendar <ArrowRight size={14} /></Link></div>
        {todayBookings.length ? <ul className="dashboard-booking-list">{todayBookings.map((booking) => <li key={booking.id}>
          <time>{fmtTime(booking.startsAt, tenant.timezone)}</time>
          <div><Link href={`/dashboard/bookings/${booking.id}`}>{booking.customer.name}</Link><span>{booking.service.name}</span></div>
          <span className={`dashboard-booking-status status-${booking.status.toLowerCase()}`}>{booking.status.replace("_", " ")}</span>
        </li>)}</ul> : <p className="dashboard-empty-inline">No upcoming appointments today.</p>}
      </section>
      <section className="dashboard-panel">
        <div className="dashboard-panel-header"><div><p className="dashboard-panel-kicker">Latest activity</p><h2>Recent bookings</h2></div><Link href="/dashboard/bookings" className="dashboard-panel-link">View all <ArrowRight size={14} /></Link></div>
        {recentBookings.length ? <ul className="dashboard-booking-list dashboard-recent-list">{recentBookings.map((booking) => <li key={booking.id}>
          <span className="dashboard-recent-avatar">{booking.customer.name.slice(0, 1).toUpperCase()}</span>
          <div><Link href={`/dashboard/bookings/${booking.id}`}>{booking.customer.name}</Link><span>{booking.service.name}</span></div>
          <span className="dashboard-recent-date">{fmtDate(booking.startsAt, tenant.timezone)}<small>{booking.status.replace("_", " ")}</small></span>
        </li>)}</ul> : <p className="dashboard-empty-inline">Your bookings will appear here when customers book.</p>}
      </section>
    </div>

    <section className="dashboard-share-panel">
      <div className="dashboard-share-qr"><img src={qr} alt={`QR code for ${link}`} width={112} height={112} /></div>
      <div className="dashboard-share-copy"><p className="dashboard-panel-kicker">Public booking page</p><h2>Share your availability</h2>
        <input readOnly value={link} aria-label="Booking link" className={input} />
        <div className="dashboard-share-actions"><a href={`https://wa.me/?text=${encodeURIComponent("Book your next appointment with me here: " + link)}`}><Share2 size={14} /> Share on WhatsApp</a><a href={qr} download={`${tenant.slug}-qr.png`}><Download size={14} /> Download QR</a></div>
      </div>
    </section>
  </div>;
}
