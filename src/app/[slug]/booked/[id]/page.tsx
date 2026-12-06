import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Check, Clock3, MessageCircle, UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { fmtDate, fmtTime } from "@/lib/time";
import { kes } from "@/lib/util";
export const metadata = { title: "Booking confirmed", robots: { index: false, follow: false } };
export default async function Booked({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const b = await db.booking.findFirst({ where: { id, tenant: { slug } }, include: { service: true, tenant: true, customer: true } }); if (!b) notFound();
  const tz = b.tenant.timezone;
  const wa = b.tenant.whatsapp?.replace(/\D/g, "");
  const confirmed = b.status === "CONFIRMED";
  return <main className="container-narrow booking-confirmation">
    <article className={`appointment-receipt${confirmed ? " is-confirmed" : " is-pending"}`}>
      <header className="appointment-receipt-header">
        <span className="appointment-receipt-check" aria-hidden="true"><Check size={26} strokeWidth={2.5} /></span>
        <p className="appointment-receipt-eyebrow">{confirmed ? "Your booking is confirmed" : "Your request is with the business"}</p>
        <h1>{confirmed ? "Appointment confirmed" : "Request received"}</h1>
        <p className="appointment-receipt-intro">
          {confirmed
            ? `You're all set. ${b.tenant.name} is looking forward to seeing you.`
            : `${b.tenant.name} will review your request and confirm the appointment shortly.`}
        </p>
        <span className={`appointment-receipt-status${confirmed ? " is-confirmed" : " is-pending"}`}>
          <span aria-hidden="true" />{confirmed ? "Confirmed" : "Awaiting confirmation"}
        </span>
      </header>

      <section className="appointment-receipt-content" aria-label="Appointment details">
        <div className="appointment-detail-grid">
          <div className="appointment-detail appointment-detail-service">
            <span className="appointment-detail-icon"><CalendarDays size={19} aria-hidden="true" /></span>
            <div><span>Service</span><strong>{b.service.name}</strong></div>
            <strong className="appointment-detail-price">{kes(b.service.priceKes)}</strong>
          </div>
          <div className="appointment-detail">
            <span className="appointment-detail-icon"><CalendarDays size={18} aria-hidden="true" /></span>
            <div><span>Date</span><strong>{fmtDate(b.startsAt, tz)}</strong></div>
          </div>
          <div className="appointment-detail">
            <span className="appointment-detail-icon"><Clock3 size={18} aria-hidden="true" /></span>
            <div><span>Time</span><strong>{fmtTime(b.startsAt, tz)} – {fmtTime(b.endsAt, tz)}</strong></div>
          </div>
          <div className="appointment-detail appointment-detail-customer">
            <span className="appointment-detail-icon"><UserRound size={18} aria-hidden="true" /></span>
            <div><span>Booked for</span><strong>{b.customer.name}</strong></div>
          </div>
        </div>

        {b.status === "PENDING" && <p className="appointment-receipt-note">
          Keep an eye on your messages for the business&apos;s confirmation.
        </p>}
      </section>

      <footer className="appointment-receipt-footer">
        {wa && <a className="appointment-receipt-contact" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
          <MessageCircle size={17} aria-hidden="true" /> Message on WhatsApp
        </a>}
        <Link className="appointment-receipt-back" href={`/${slug}`}>Back to {b.tenant.name}</Link>
      </footer>
    </article>
    <p className="appointment-receipt-footnote">Need to make a change? Contact {b.tenant.name} directly.</p>
  </main>;
}
