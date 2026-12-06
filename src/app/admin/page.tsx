import Link from "next/link";
import { BookingStatus } from "@prisma/client";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { Activity, Building2, CalendarCheck2, CalendarDays, ShieldAlert, UsersRound } from "lucide-react";

export const metadata = { title: "Platform overview", robots: { index: false, follow: false } };

function TrendChart({ signups, bookings }: { signups: number[]; bookings: number[] }) {
  const max = Math.max(1, ...signups, ...bookings);
  const points = (values: number[]) => values.map((value, i) => `${(i / (values.length - 1)) * 600},${150 - value / max * 130}`).join(" ");
  return <section className="admin-panel admin-chart-panel">
    <div className="admin-panel-heading"><div><span className="admin-eyebrow">LAST 30 DAYS</span><h2>Platform activity</h2></div><span className="admin-chart-icon"><Activity size={18} /></span></div>
    <div className="admin-chart-scroll"><svg viewBox="0 0 600 180" role="img" aria-label="Daily business signups and bookings during the last 30 days" className="admin-chart">
      {[20, 60, 100, 140].map((y) => <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="var(--line)" />)}
      <polyline fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={points(signups)} />
      <polyline fill="none" stroke="var(--green)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={points(bookings)} />
      <text x="0" y="176" className="admin-chart-axis">30 days ago</text><text x="554" y="176" className="admin-chart-axis">Today</text>
    </svg><div className="admin-chart-legend"><span><i className="admin-legend-signups" />New businesses</span><span><i className="admin-legend-bookings" />Bookings</span></div></div>
  </section>;
}

export default async function AdminOverview() {
  await requirePlatformAdmin();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(todayStart.getTime() + 86400000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const chartStart = new Date(todayStart.getTime() - 29 * 86400000);
  const [businesses, activeBusinesses, suspendedBusinesses, newBusinesses, users, bookingsToday, bookingsMonth, bookingGroups, signups, bookingDates, latest] = await Promise.all([
    db.tenant.count(),
    db.tenant.count({ where: { status: "ACTIVE" } }),
    db.tenant.count({ where: { status: "SUSPENDED" } }),
    db.tenant.count({ where: { createdAt: { gte: monthStart } } }),
    db.user.count(),
    db.booking.count({ where: { startsAt: { gte: todayStart, lt: tomorrow } } }),
    db.booking.count({ where: { startsAt: { gte: monthStart } } }),
    db.booking.groupBy({ by: ["status"], _count: { _all: true } }),
    db.tenant.findMany({ where: { createdAt: { gte: chartStart } }, select: { createdAt: true } }),
    db.booking.findMany({ where: { startsAt: { gte: chartStart } }, select: { startsAt: true } }),
    db.tenant.findMany({ orderBy: { createdAt: "desc" }, take: 10, select: { id: true, name: true, slug: true, createdAt: true, status: true } }),
  ]);
  const signupsByDay = Array(30).fill(0) as number[];
  const bookingsByDay = Array(30).fill(0) as number[];
  for (const row of signups) signupsByDay[Math.floor((row.createdAt.getTime() - chartStart.getTime()) / 86400000)] += 1;
  for (const row of bookingDates) bookingsByDay[Math.floor((row.startsAt.getTime() - chartStart.getTime()) / 86400000)] += 1;
  const cards = [
    { label: "Total businesses", value: businesses, note: "All registered businesses", icon: Building2, tone: "gold" },
    { label: "Active businesses", value: activeBusinesses, note: "Currently accepting bookings", icon: CalendarCheck2, tone: "green" },
    { label: "Suspended", value: suspendedBusinesses, note: "Not accepting bookings", icon: ShieldAlert, tone: "rose" },
    { label: "New this month", value: newBusinesses, note: "Business signups this month", icon: Activity, tone: "blue" },
    { label: "Total users", value: users, note: "Tenant and platform accounts", icon: UsersRound, tone: "violet" },
    { label: "Bookings today", value: bookingsToday, note: "Across all businesses", icon: CalendarDays, tone: "gold" },
    { label: "Bookings this month", value: bookingsMonth, note: "Month to date", icon: CalendarCheck2, tone: "green" },
  ] as const;
  return <div className="admin-page admin-overview">
    <div className="admin-page-heading"><div><span className="admin-eyebrow">PLATFORM / OVERVIEW</span><h1>Good to see you.</h1><p>Here’s the latest activity across your Bookit platform.</p></div><div className="admin-live-pill"><span />Live platform data</div></div>
    <section aria-label="Platform totals" className="admin-stat-grid">{cards.map(({ label, value, note, icon: Icon, tone }) => <article key={label} className="admin-stat-card"><div className={`admin-stat-icon admin-tone-${tone}`}><Icon size={19} strokeWidth={2} /></div><p>{label}</p><strong>{value.toLocaleString()}</strong><small>{note}</small></article>)}</section>
    <section className="admin-overview-grid"><TrendChart signups={signupsByDay} bookings={bookingsByDay} /><div className="admin-panel admin-status-panel"><div className="admin-panel-heading"><div><span className="admin-eyebrow">BOOKING HEALTH</span><h2>Bookings by status</h2></div><span className="admin-chart-icon"><CalendarDays size={18} /></span></div><ul className="admin-status-list">{Object.values(BookingStatus).map((status) => <li key={status}><span><i className={`admin-status-dot admin-status-${status.toLowerCase()}`} />{status.replaceAll("_", " ")}</span><strong>{bookingGroups.find((group) => group.status === status)?._count._all ?? 0}</strong></li>)}</ul><p className="admin-panel-footnote">All recorded bookings · no revenue figures</p></div></section>
    <section className="admin-panel admin-recent-panel"><div className="admin-panel-heading"><div><span className="admin-eyebrow">LATEST ACCOUNTS</span><h2>Recent businesses</h2></div><Link href="/admin/businesses" className="admin-text-link">View all businesses <span aria-hidden="true">→</span></Link></div><div className="overflow-x-auto"><table className="admin-table min-w-[580px] text-left text-sm"><thead><tr><th>Business</th><th>Slug</th><th>Status</th><th>Created</th></tr></thead><tbody>{latest.length ? latest.map((tenant) => <tr key={tenant.id}><td><Link className="admin-table-primary" href={`/admin/businesses/${tenant.id}`}>{tenant.name}</Link></td><td><span className="admin-mono">{tenant.slug}</span></td><td><span className={`admin-status-pill ${tenant.status === "ACTIVE" ? "admin-pill-active" : "admin-pill-suspended"}`}>{tenant.status.toLowerCase()}</span></td><td>{tenant.createdAt.toLocaleDateString()}</td></tr>) : <tr><td className="admin-empty-cell" colSpan={4}>No businesses have registered yet.</td></tr>}</tbody></table></div></section>
  </div>;
}
