import Link from "next/link";
import { CreditCard, Info } from "lucide-react";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fmtDate } from "@/lib/time";
import { kes } from "@/lib/util";

const STATUSES = ["NOT_REQUIRED", "UNPAID", "PAID", "REFUNDED"] as const;

export default async function Payments({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { tid, tenant } = await requireOwner();
  const selected = (await searchParams).status;
  const status = STATUSES.find((candidate) => candidate === selected);
  const [counts, bookings] = await Promise.all([
    db.booking.groupBy({ by: ["paymentStatus"], where: { tenantId: tid }, _count: { _all: true } }),
    db.booking.findMany({
      where: { tenantId: tid, ...(status ? { paymentStatus: status } : {}) },
      include: { service: { select: { name: true, priceKes: true } }, customer: { select: { name: true } } },
      orderBy: { startsAt: "desc" },
      take: 200,
    }),
  ]);
  const countFor = (key: typeof STATUSES[number]) => counts.find((row) => row.paymentStatus === key)?._count._all ?? 0;
  const markedPaid = bookings.filter((booking) => booking.paymentStatus === "PAID").reduce((total, booking) => total + booking.service.priceKes, 0);

  return <div className="tenant-management-page tenant-payments-page">
    <header className="tenant-management-header">
      <div><p className="tenant-management-eyebrow">Booking finance</p><h1>Payments</h1><p>Manual payment-status tracking. Bookit does not process payments.</p></div>
      <span className="tenant-management-header-icon"><CreditCard size={20} /></span>
    </header>
    <div className="tenant-payment-summary">
      {STATUSES.map((item) => <Link key={item} href={item === status ? "/dashboard/payments" : `?status=${item}`} className={item === status ? "is-selected" : ""}>
        <p>{item.replace("_", " ")}</p><strong>{countFor(item)}</strong>
      </Link>)}
    </div>
    <div className="tenant-payment-note"><Info size={15} /><p>Booking value marked PAID: <strong>{kes(markedPaid)}</strong>. This is not verified transaction or revenue data.</p></div>
    <section className="tenant-management-panel tenant-payment-list-panel">
      <div className="tenant-panel-heading"><div><p>{status ? status.replace("_", " ") : "All statuses"}</p><h2>Booking payment statuses</h2></div>{status && <Link href="/dashboard/payments">Clear filter</Link>}</div>
      {bookings.length === 0 ? <p className="tenant-empty-text">No bookings match this payment status.</p> :
        <div className="tenant-payment-list">
          {bookings.map((booking) => <article key={booking.id}>
            <span className="tenant-payment-avatar">{booking.customer.name.slice(0, 1).toUpperCase()}</span>
            <div><Link href={`/dashboard/bookings/${booking.id}`}>{booking.customer.name}</Link><span>{booking.service.name}</span></div>
            <div className="tenant-payment-date"><span>{fmtDate(booking.startsAt, tenant.timezone)}</span><small>{kes(booking.service.priceKes)}</small></div>
            <span className={`tenant-payment-status payment-${booking.paymentStatus.toLowerCase()}`}>{booking.paymentStatus.replace("_", " ")}</span>
          </article>)}
        </div>}
      {bookings.length === 200 && <p className="tenant-panel-limit">Showing the latest 200 bookings.</p>}
    </section>
  </div>;
}
