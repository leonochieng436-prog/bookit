import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenant } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate, fmtTime, inputDate } from "@/lib/time";
import { kes } from "@/lib/util";
import BookingDetailForms from "../BookingDetailForms";

export default async function BookingDetails({ params }: { params: Promise<{ id: string }> }) {
  const [{ tid, tenant, role }, { id }] = await Promise.all([requireTenant(), params]);
  const booking = await db.booking.findFirst({
    where: { id, tenantId: tid },
    include: { service: true, customer: true },
  });
  if (!booking) notFound();

  return <div>
    <Link href="/dashboard/bookings" className="text-sm font-semibold underline">Back to bookings</Link>
    <h1 className="mt-3">Booking details</h1>
    <p className="mt-1 text-sm text-muted">Reference {booking.id}</p>
    <section className="mt-6 grid gap-3 rounded-xl border bg-white p-5 sm:grid-cols-2">
      <div><h2>Customer</h2><Link className="mt-1 inline-block font-semibold underline" href={`/dashboard/customers/${booking.customer.id}`}>{booking.customer.name}</Link><p className="text-sm text-muted">{booking.customer.phone}{booking.customer.email ? ` · ${booking.customer.email}` : ""}</p></div>
      <div><h2>Service</h2><p className="mt-1 font-semibold">{booking.service.name}</p><p className="text-sm text-muted">{booking.service.durationMin} min · {kes(booking.service.priceKes)}</p></div>
      <div><h2>Appointment</h2><p className="mt-1">{fmtDate(booking.startsAt, tenant.timezone)} · {fmtTime(booking.startsAt, tenant.timezone)}–{fmtTime(booking.endsAt, tenant.timezone)}</p></div>
      <div><h2>Created</h2><p className="mt-1">{fmtDate(booking.createdAt, tenant.timezone)} · {fmtTime(booking.createdAt, tenant.timezone)}</p></div>
    </section>
    <div className="mt-6"><BookingDetailForms booking={booking} date={inputDate(booking.startsAt, tenant.timezone)} time={fmtTime(booking.startsAt, tenant.timezone)} serviceId={booking.serviceId} timezone={tenant.timezone} canManagePayments={role === "OWNER"} /></div>
  </div>;
}
