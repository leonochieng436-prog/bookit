import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import BookingForm from "./BookingForm";
import { fmtTime, todayStr } from "@/lib/time";
import { getSlots } from "@/lib/slots";
import { getBookingCapacity } from "@/lib/subscription-entitlements";
import { hasReachedPlanLimit } from "@/lib/subscription-plans";
import type { Metadata } from "next";
import { getCanonicalUrl } from "@/lib/seo";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tenant = await db.tenant.findUnique({
    where: { slug },
    select: { status: true, website: { select: { publishedAt: true } } },
  });
  const isPublished = tenant?.status === "ACTIVE"
    && tenant.website?.publishedAt !== null
    && tenant.website?.publishedAt !== undefined;
  if (!isPublished) {
    return { title: "Book an appointment", robots: { index: false, follow: false } };
  }

  const canonicalUrl = getCanonicalUrl(`/${encodeURIComponent(slug)}/book`);
  return {
    title: "Book an appointment",
    robots: { index: true, follow: true },
    alternates: canonicalUrl ? { canonical: canonicalUrl } : undefined,
  };
}
export default async function Book({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ service?: string }> }) {
  const t = await db.tenant.findUnique({ where: { slug: (await params).slug }, include: { services: { where: { active: true, archived: false }, orderBy: { createdAt: "asc" } } } }); if (!t) notFound();
  if (t.status === "SUSPENDED") return <main className="container-narrow py-20 text-center"><h1>This business is not accepting bookings right now</h1></main>;
  const sv = (await searchParams).service;
  const today = todayStr(t.timezone);
  const selectedService = t.services.find((service) => service.id === sv) ?? t.services[0];
  const capacity = selectedService ? await getBookingCapacity(db, t.id, t.timezone) : null;
  const bookingLimitReached = Boolean(capacity && hasReachedPlanLimit(capacity.used, capacity.limit));
  const initialSlots = selectedService && !bookingLimitReached ? await getSlots(t, selectedService, today) : [];
  return <main className="booking-page">
    <div className="booking-page-inner">
      <div className="booking-breadcrumb">
        <Link href={`/${t.slug}`} className="booking-breadcrumb-business">
          {t.logoUrl ? <img src={t.logoUrl} alt="" width={28} height={28} /> : <span>{t.name.slice(0, 1).toUpperCase()}</span>}
          {t.name}
        </Link>
        <span aria-hidden="true">›</span>
        <span>Booking</span>
      </div>
      <header className="booking-page-heading">
        <h1>Select Date and Time</h1>
        <p>Choose a service, date, and available time for your appointment.</p>
      </header>
      {t.services.length === 0 ? <section className="booking-empty-state"><strong>Booking is not available yet</strong><p>This business has not added any services. Please check back later.</p><Link href={`/${t.slug}`}>Return to business page</Link></section> :
        <BookingForm
          slug={t.slug}
          today={today}
          timezone={t.timezone}
          business={{ name: t.name, phone: t.phone, whatsapp: t.whatsapp }}
          services={t.services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, priceKes: s.priceKes }))}
          initial={selectedService.id}
          initialSlots={initialSlots.map((slot) => ({ iso: slot.toISOString(), label: fmtTime(slot, t.timezone) }))}
          initialBookingLimitReached={bookingLimitReached}
        />}
    </div>
  </main>;
}
