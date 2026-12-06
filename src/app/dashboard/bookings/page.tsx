import Link from "next/link";
import { CalendarDays, MessageCircle } from "lucide-react";
import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import { addDays, fmtDate, fmtTime, isDateString, todayStr, zonedTime } from "@/lib/time";
import { kes } from "@/lib/util";
import { createWhatsAppLink } from "@/lib/whatsapp";
import { setBookingStatus } from "./actions";

const STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"] as const;

export default async function Bookings({ searchParams }: { searchParams: Promise<{ date?: string; q?: string; status?: string; serviceId?: string; page?: string }> }) {
  const { tid, tenant } = await requireTenant();
  const params = await searchParams;
  const date = params.date && isDateString(params.date) ? params.date : "";
  const query = params.q?.trim().slice(0, 100) ?? "";
  const status = STATUSES.find((candidate) => candidate === params.status);
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1));
  const services = await db.service.findMany({ where: { tenantId: tid }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const serviceId = services.some((service) => service.id === params.serviceId) ? params.serviceId : "";
  const rows = await db.booking.findMany({
    where: {
      tenantId: tid,
      ...(date ? { startsAt: { gte: zonedTime(date, 0, tenant.timezone), lt: zonedTime(addDays(date, 1), 0, tenant.timezone) } } : {}),
      ...(status ? { status } : {}),
      ...(serviceId ? { serviceId } : {}),
      ...(query ? { OR: [
        { customer: { is: { name: { contains: query, mode: "insensitive" } } } },
        { customer: { is: { phone: { contains: query } } } },
        { service: { is: { name: { contains: query, mode: "insensitive" } } } },
      ] } : {}),
    },
    orderBy: { startsAt: "asc" },
    include: { service: true, customer: true },
    skip: (page - 1) * 100,
    take: 100,
  });
  const pageUrl = (pageValue: number, dateValue = date) => {
    const next = new URLSearchParams();
    if (dateValue) next.set("date", dateValue);
    if (query) next.set("q", query);
    if (status) next.set("status", status);
    if (serviceId) next.set("serviceId", serviceId);
    next.set("page", String(pageValue));
    return `?${next.toString()}`;
  };

  return <div className="tenant-management-page tenant-bookings-page">
    <header className="tenant-management-header">
      <div><p className="tenant-management-eyebrow">Appointment management</p><h1>Bookings</h1><p>{date ? fmtDate(zonedTime(date, 720, tenant.timezone), tenant.timezone) : "All appointment dates"} · Times shown in {tenant.timezone}</p></div>
      <Link href="/dashboard/bookings/new" className="button-primary">Create booking</Link>
    </header>
    <aside className="tenant-booking-whatsapp-note">
      <MessageCircle size={17} aria-hidden="true" />
      <p>WhatsApp opens with an appointment message ready to review. You can send it without an API key; press <strong>Send</strong> in WhatsApp to deliver it.</p>
    </aside>
    <form method="get" className="tenant-booking-filters tenant-management-panel">
      <label>Search<input name="q" defaultValue={query} placeholder="Customer, phone, service" className="form-control mt-1 w-full" /></label>
      <label>Date<input type="date" name="date" defaultValue={date} className="form-control mt-1 w-full" /></label>
      <label>Status<select name="status" defaultValue={status ?? ""} className="form-control mt-1 w-full"><option value="">All statuses</option>{STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Service<select name="serviceId" defaultValue={serviceId} className="form-control mt-1 w-full"><option value="">All services</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
      <div className="tenant-booking-filter-actions"><button className="button-primary" type="submit">Apply filters</button><Link href="/dashboard/bookings">Clear</Link></div>
    </form>

    {rows.length === 0 ? <p className="tenant-booking-empty">No bookings match these filters.</p> :
      <section className="tenant-management-panel tenant-booking-results" aria-label="Bookings">
        <div className="tenant-booking-results-heading"><strong>{rows.length === 100 ? "100+" : rows.length} bookings</strong><span>Sorted by appointment time</span></div>
        <ul className="tenant-booking-list">
          {rows.map((booking) => {
            const statusLabel = booking.status.replace(/_/g, " ").toLowerCase();
            const whatsappMessage = `Hello ${booking.customer.name}, this is ${tenant.name}. Here are the details for your ${booking.service.name} appointment: ${fmtDate(booking.startsAt, tenant.timezone)} at ${fmtTime(booking.startsAt, tenant.timezone)} (${tenant.timezone}). Current status: ${statusLabel}. Please reply if you have any questions.`;
            const whatsappUrl = createWhatsAppLink(booking.customer.phone, whatsappMessage);

            return <li key={booking.id} className="tenant-booking-row">
              <div className="tenant-booking-time">
                <CalendarDays size={16} aria-hidden="true" />
                <div><strong>{fmtTime(booking.startsAt, tenant.timezone)}</strong><span>{fmtDate(booking.startsAt, tenant.timezone)}</span></div>
              </div>
              <div className="tenant-booking-info">
                <div className="tenant-booking-title">
                  <Link href={`/dashboard/bookings/${booking.id}`}>{booking.customer.name}</Link>
                  <span className={`tenant-booking-status is-${booking.status.toLowerCase()}`}>{booking.status.replace(/_/g, " ")}</span>
                </div>
                <p>{booking.service.name} · {fmtTime(booking.endsAt, tenant.timezone)} · {kes(booking.service.priceKes)}</p>
                <span className="tenant-booking-phone">{booking.customer.phone} · Payment: {booking.paymentStatus.replace(/_/g, " ").toLowerCase()}</span>
              </div>
              <div className="tenant-booking-actions">
                {whatsappUrl
                  ? <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="tenant-booking-whatsapp"><MessageCircle size={15} aria-hidden="true" /> WhatsApp</a>
                  : <span className="tenant-booking-whatsapp-unavailable" title="Update this customer's phone number to a valid international number">WhatsApp unavailable</span>}
                <form action={setBookingStatus} className="tenant-booking-status-form">
                  <input type="hidden" name="id" value={booking.id} />
                  <label className="sr-only" htmlFor={`status-${booking.id}`}>Update status for {booking.customer.name}</label>
                  <select id={`status-${booking.id}`} name="status" defaultValue={booking.status} className="form-control">
                    {STATUSES.map((item) => <option key={item} value={item}>{item.replace(/_/g, " ")}</option>)}
                  </select>
                  <button className="tenant-booking-save">Save</button>
                </form>
              </div>
            </li>;
          })}
        </ul>
      </section>}
    <nav aria-label="Booking navigation" className="mt-5 flex flex-wrap justify-between gap-4 text-sm">
      <div className="flex flex-wrap gap-4">
        {date && <><Link href={pageUrl(1, addDays(date, -1))}>Previous day</Link><Link href={pageUrl(1, todayStr(tenant.timezone))}>Today</Link><Link href={pageUrl(1, addDays(date, 1))}>Next day</Link><Link href={pageUrl(1, "")}>All dates</Link></>}
        {!date && <Link href={pageUrl(1, todayStr(tenant.timezone))}>Today&apos;s bookings</Link>}
      </div>
      <div className="flex gap-4">{page > 1 && <Link href={pageUrl(page - 1)}>Previous page</Link>}{rows.length === 100 && <Link href={pageUrl(page + 1)}>Next page</Link>}</div>
    </nav>
  </div>;
}
