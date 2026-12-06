import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Mail, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import { fmtDate, fmtTime } from "@/lib/time";
import { kes } from "@/lib/util";
import CustomerForm from "../CustomerForm";

export default async function CustomerDetails({ params }: { params: Promise<{ id: string }> }) {
  const [{ tid, tenant }, { id }] = await Promise.all([requireTenant(), params]);
  const customer = await db.customer.findFirst({
    where: { id, tenantId: tid },
    include: {
      _count: { select: { bookings: true } },
      bookings: { where: { tenantId: tid }, include: { service: true }, orderBy: { startsAt: "desc" }, take: 100 },
    },
  });
  if (!customer) notFound();

  const initials = customer.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return <div className="admin-customer-detail">
    <Link href="/dashboard/customers" className="customer-back-link"><ArrowLeft size={15} /> Customers</Link>
    <header className="customer-detail-header">
      <div className="customer-detail-person">
        <span className="customer-detail-avatar">{initials}</span>
        <div><p className="admin-page-eyebrow">Customer profile</p><h1>{customer.name}</h1>
          <div className="customer-detail-contact">
            <span><Phone size={13} /> {customer.phone}</span>
            {customer.email && <span><Mail size={13} /> {customer.email}</span>}
          </div>
        </div>
      </div>
    </header>

    <section className="customer-detail-summary" aria-label="Customer summary">
      <article><span><CalendarDays size={17} /></span><div><p>Total appointments</p><strong>{customer._count.bookings}</strong></div></article>
      <article><span><CalendarDays size={17} /></span><div><p>Last appointment</p><strong>{customer.bookings[0] ? fmtDate(customer.bookings[0].startsAt, tenant.timezone) : "None"}</strong></div></article>
    </section>

    <div className="customer-detail-grid">
      <section className="customer-detail-panel customer-edit-panel">
        <div className="customer-panel-header"><div><p className="admin-page-eyebrow">Profile</p><h2>Customer details</h2></div></div>
        <CustomerForm customer={customer} />
      </section>

      <section className="customer-detail-panel customer-history-panel">
        <div className="customer-panel-header"><div><p className="admin-page-eyebrow">Appointments</p><h2>Booking history</h2></div></div>
        {customer.bookings.length === 0 ? <div className="customer-empty customer-history-empty"><span><CalendarDays size={22} /></span><h3>No appointments yet</h3><p>Bookings for this customer will appear here.</p></div> :
          <div className="customer-history-list">
            {customer.bookings.map((booking) => <article key={booking.id}>
              <div className="customer-history-date"><strong>{fmtDate(booking.startsAt, tenant.timezone)}</strong><span>{fmtTime(booking.startsAt, tenant.timezone)}–{fmtTime(booking.endsAt, tenant.timezone)}</span></div>
              <div className="customer-history-service"><strong>{booking.service.name}</strong><span>{kes(booking.service.priceKes)}</span></div>
              <div className="customer-history-status"><span className={`customer-status status-${booking.status.toLowerCase()}`}>{booking.status.replace("_", " ")}</span><small>{booking.paymentStatus.replace("_", " ")}</small></div>
            </article>)}
          </div>}
        {customer._count.bookings > customer.bookings.length && <p className="customer-history-note">Showing the latest {customer.bookings.length} of {customer._count.bookings} bookings.</p>}
      </section>
    </div>
  </div>;
}
