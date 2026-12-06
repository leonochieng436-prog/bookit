"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Clock3, MessageCircle, Phone } from "lucide-react";
import { createBooking } from "./actions";
import { btn, input, kes } from "@/lib/util";
import { createWhatsAppLink } from "@/lib/whatsapp";

type Sv = { id: string; name: string; durationMin: number; priceKes: number };
type Business = { name: string; phone: string | null; whatsapp: string | null };
type CalendarDay = { value: string; day: number; inMonth: boolean };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatBookingDate(date: string, timezone: string) {
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
}

function getCalendarDays(month: string): CalendarDay[] {
  const [year, monthNumber] = month.split("-").map(Number);
  const monthIndex = monthNumber - 1;
  const firstWeekday = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7;

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(Date.UTC(year, monthIndex, index - firstWeekday + 1));
    return {
      value: date.toISOString().slice(0, 10),
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === monthIndex,
    };
  });
}

function formatMonth(month: string) {
  return new Intl.DateTimeFormat("en-KE", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${month}-01T12:00:00Z`));
}

function shiftMonth(month: string, amount: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + amount, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatTime(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-KE", { timeZone: timezone, hour: "numeric", minute: "2-digit", hour12: true }).format(date);
}

export default function BookingForm({
  slug,
  services,
  initial,
  initialSlots,
  initialBookingLimitReached,
  today,
  timezone,
  business,
}: {
  slug: string;
  services: Sv[];
  initial: string;
  initialSlots: { iso: string; label: string }[];
  initialBookingLimitReached: boolean;
  today: string;
  timezone: string;
  business: Business;
}) {
  const [serviceId, setServiceId] = useState(initial);
  const [date, setDate] = useState(today);
  const [calendarMonth, setCalendarMonth] = useState(today.slice(0, 7));
  const [slots, setSlots] = useState(initialSlots);
  const [bookingLimitReached, setBookingLimitReached] = useState(initialBookingLimitReached);
  const [start, setStart] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [state, action, pending] = useActionState(createBooking, {} as { error?: string });
  const initialRequest = useRef(true);
  const selectedService = services.find((service) => service.id === serviceId) ?? services[0];
  const selectedSlot = slots.find((slot) => slot.iso === start);
  const businessWhatsappUrl = business.whatsapp ? createWhatsAppLink(business.whatsapp, "") : null;
  const calendarDays = getCalendarDays(calendarMonth);
  const monthLabel = formatMonth(calendarMonth);

  useEffect(() => {
    if (initialRequest.current) {
      initialRequest.current = false;
      return;
    }
    let live = true;
    setLoading(true);
    setSlots([]);
    setBookingLimitReached(false);
    setStart("");
    setLoadError("");
    const query = new URLSearchParams({ slug, service: serviceId, date });
    fetch(`/api/slots?${query}`, { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Could not load available times. Try changing the date or refreshing.");
      return response.json();
    }).then((result: { slots: { iso: string; label: string }[]; bookingLimitReached?: boolean }) => {
      if (live) {
        setSlots(result.slots);
        setBookingLimitReached(result.bookingLimitReached === true);
      }
    }).catch((error: unknown) => {
      if (live) {
        setSlots([]);
        setLoadError(error instanceof Error ? error.message : "Could not load available times.");
      }
    }).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [slug, serviceId, date]);

  return <form action={action} className="public-booking-layout">
    <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
    <input type="hidden" name="slug" value={slug} />
    <input type="hidden" name="serviceId" value={serviceId} />
    <input type="hidden" name="date" value={date} />
    <input type="hidden" name="start" value={start} />

    <div className="booking-form-main">
      <section className="booking-service-picker">
        <label htmlFor="booking-service">Service</label>
        <select id="booking-service" value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
          {services.map((service) => <option value={service.id} key={service.id}>{service.name} · {service.durationMin} min · {kes(service.priceKes)}</option>)}
        </select>
        <span><Clock3 size={14} aria-hidden="true" /> {selectedService.durationMin} minutes</span>
      </section>

      <div className="booking-schedule-grid">
        <section className="booking-calendar-card" aria-label="Choose appointment date">
          <div className="booking-panel-heading">
            <div><p>Appointment date</p><h2>{monthLabel}</h2></div>
            <div className="booking-calendar-navigation">
              <button type="button" onClick={() => setCalendarMonth(shiftMonth(calendarMonth, -1))} disabled={calendarMonth <= today.slice(0, 7)} aria-label="Previous month"><ChevronLeft size={17} /></button>
              <button type="button" onClick={() => setCalendarMonth(shiftMonth(calendarMonth, 1))} aria-label="Next month"><ChevronRight size={17} /></button>
            </div>
          </div>
          <div className="booking-calendar-grid" role="group" aria-label={monthLabel}>
            {WEEKDAYS.map((day) => <span className="booking-calendar-weekday" key={day}>{day}</span>)}
            {calendarDays.map((day) => <button
              type="button"
              key={day.value}
              disabled={!day.inMonth || day.value < today}
              aria-label={formatBookingDate(day.value, timezone)}
              aria-pressed={day.value === date}
              onClick={() => {
                setDate(day.value);
                setCalendarMonth(day.value.slice(0, 7));
              }}
              className={`booking-calendar-day${!day.inMonth ? " is-outside" : ""}${day.value === date ? " is-selected" : ""}${day.value === today ? " is-today" : ""}`}
            >{day.day}</button>)}
          </div>
          <div className="booking-calendar-legend"><span /> Selected date</div>
        </section>

        <section className="booking-times-card" aria-label="Choose appointment time">
          <div className="booking-panel-heading">
            <div><p>Available times</p><h2>{date === today ? "Today" : formatBookingDate(date, timezone)}</h2></div>
          </div>
          {loading && slots.length === 0 ? <p className="booking-slot-message" role="status">Finding available times…</p> :
            loadError ? <p className="booking-slot-message is-error" role="alert">{loadError}</p> :
              slots.length === 0 ? <p className="booking-slot-message" role={bookingLimitReached ? "status" : undefined}>{bookingLimitReached
                ? "This business has reached its monthly booking limit. Contact them to arrange an appointment."
                : "No times available for this date. Choose another day."}</p> :
                <div className="booking-time-list">{slots.map((slot) => {
                  const end = new Date(new Date(slot.iso).getTime() + selectedService.durationMin * 60000);
                  return <button type="button" key={slot.iso} onClick={() => setStart(slot.iso)} aria-pressed={start === slot.iso} className={start === slot.iso ? "is-selected" : ""}>
                    <span className="booking-time-radio" aria-hidden="true">{start === slot.iso && <Check size={11} />}</span>
                    <span>{formatTime(new Date(slot.iso), timezone)} – {formatTime(end, timezone)}</span>
                  </button>;
                })}</div>}
        </section>
      </div>

      <section className="booking-customer-card">
        <div className="booking-panel-heading">
          <div><p>Your contact details</p><h2>Your details</h2></div>
          <span>The business will use these details about your booking.</span>
        </div>
        <div className="booking-customer-fields">
          <label>Full name<input name="name" required minLength={2} maxLength={100} autoComplete="name" placeholder="Your name" className={input} /></label>
          <label>Phone number<input name="phone" required autoComplete="tel" placeholder="0712 345 678" className={input} /></label>
          <label className="booking-field-wide">Email <span>(optional)</span><input name="email" type="email" autoComplete="email" placeholder="you@example.com" className={input} /></label>
          <label className="booking-field-wide">Note for the business <span>(optional)</span><textarea name="notes" rows={3} maxLength={500} placeholder="Anything you'd like us to know?" className={input} /></label>
        </div>
      </section>
    </div>

    <aside className="booking-summary-column">
      <section className="booking-summary-card">
        <p className="booking-summary-eyebrow">Your appointment</p>
        <h2>Booking summary</h2>
        <div className="booking-summary-business"><span>{business.name.slice(0, 1).toUpperCase()}</span><strong>{business.name}</strong></div>
        <dl className="booking-summary-details">
          <div><dt>Service</dt><dd>{selectedService.name}</dd></div>
          <div><dt>Date</dt><dd>{formatBookingDate(date, timezone)}</dd></div>
          <div><dt>Time</dt><dd>{selectedSlot ? `${formatTime(new Date(selectedSlot.iso), timezone)} – ${formatTime(new Date(new Date(selectedSlot.iso).getTime() + selectedService.durationMin * 60000), timezone)}` : "Choose a time"}</dd></div>
          <div><dt>Duration</dt><dd>{selectedService.durationMin} minutes</dd></div>
        </dl>
        <div className="booking-summary-total"><span>Service price</span><strong>{kes(selectedService.priceKes)}</strong></div>
        {state.error && <p role="alert" className="booking-form-error">{state.error}</p>}
        <button disabled={pending || !start} className={btn + " booking-submit-button"}>{pending ? "Booking…" : "Confirm booking"}</button>
        {businessWhatsappUrl && <button type="submit" name="confirmationMethod" value="whatsapp" disabled={pending || !start} className="booking-whatsapp-submit-button">
          <MessageCircle size={16} aria-hidden="true" />{pending ? "Opening WhatsApp…" : "Confirm booking via WhatsApp"}
        </button>}
        <p className="booking-summary-footnote">{businessWhatsappUrl
          ? "Your booking is recorded, then WhatsApp opens with the details ready. Review the message and press Send."
          : "Your booking status will be shown after you submit."}</p>
      </section>
      {(business.phone || businessWhatsappUrl) && <section className="booking-contact-card">
        <h3>Need help?</h3><p>Contact {business.name} about your booking.</p>
        <div>{business.phone && <a href={`tel:${business.phone}`}><Phone size={14} /> Call business</a>}
          {businessWhatsappUrl && <a href={businessWhatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp</a>}</div>
      </section>}
    </aside>
  </form>;
}
