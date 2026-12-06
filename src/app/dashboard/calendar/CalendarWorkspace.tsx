"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  MoreHorizontal,
  Plus,
  Search,
  UserRound,
} from "lucide-react";
import { addDays, weekday } from "@/lib/time";

type Booking = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  paymentStatus: string;
  notes: string | null;
  customer: { id: string; name: string; phone: string; email: string | null };
  service: { id: string; name: string; durationMin: number; priceKes: number };
};

type Props = {
  role: "OWNER" | "STAFF";
  timezone: string;
  tenantTimezone: string;
  today: string;
  selectedDate: string;
  selectedView: "day" | "week" | "month";
  label: string;
  previous: string;
  next: string;
  query: string;
  status: string;
  serviceId: string;
  customerId: string;
  startDate: string;
  endDate: string;
  services: { id: string; name: string }[];
  customers: { id: string; name: string }[];
  bookings: Booking[];
  monthBookings: Booking[];
};

const STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No show",
  RESCHEDULED: "Rescheduled",
};

const statusClass = (status: string) => `calendar-status-${status.toLowerCase()}`;
const monthStart = (date: string) => `${date.slice(0, 7)}-01`;
const nextMonth = (date: string, delta: number) =>
  new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + delta, 1, 12)).toISOString().slice(0, 10);
const monthDays = (date: string) =>
  new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0)).getUTCDate();

function formatTime(iso: string, timezone: string) {
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function localParts(iso: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minute: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

function buildFilters(props: Props, overrides: Record<string, string> = {}) {
  const values = {
    view: props.selectedView,
    date: props.selectedDate,
    q: props.query,
    status: props.status,
    serviceId: props.serviceId,
    customerId: props.customerId,
    startDate: props.startDate,
    endDate: props.endDate,
    ...overrides,
  };
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return `?${params.toString()}`;
}

export default function CalendarWorkspace(props: Props) {
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    props.bookings.find((booking) => localParts(booking.startsAt, props.timezone).date === props.selectedDate)?.id ?? null
  );

  const miniStart = monthStart(props.selectedDate);
  const miniCount = monthDays(miniStart);
  const miniCells = [
    ...Array((weekday(miniStart) + 6) % 7).fill(null),
    ...Array.from({ length: miniCount }, (_, index) => addDays(miniStart, index)),
  ];

  const dateBookings = useMemo(
    () => props.bookings.filter((booking) => localParts(booking.startsAt, props.timezone).date === props.selectedDate),
    [props.bookings, props.selectedDate, props.timezone]
  );
  const selectedBooking = props.bookings.find((booking) => booking.id === selectedBookingId) ?? null;
  const monthIndicatorDates = new Set(props.monthBookings.map((booking) => localParts(booking.startsAt, props.timezone).date));

  const firstDate = props.selectedView === "week"
    ? addDays(props.selectedDate, -((weekday(props.selectedDate) + 6) % 7))
    : props.selectedView === "month"
      ? monthStart(props.selectedDate)
      : props.selectedDate;
  const dayCount = props.selectedView === "week" ? 7 : props.selectedView === "day" ? 1 : monthDays(firstDate);
  const visibleDays = props.selectedView === "month"
    ? Array.from({ length: dayCount }, (_, index) => addDays(firstDate, index))
    : props.selectedView === "week"
      ? Array.from({ length: 7 }, (_, index) => addDays(firstDate, index))
      : [props.selectedDate];

  const layoutBookings = (day: string) => {
    const items = props.bookings
      .filter((booking) => localParts(booking.startsAt, props.timezone).date === day)
      .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
    const laneEnds: number[] = [];
    const assigned = items.map((booking) => {
      const local = localParts(booking.startsAt, props.timezone);
      const end = localParts(booking.endsAt, props.timezone).minute;
      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= local.minute);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = end;
      return { booking, lane };
    });
    const laneCount = Math.max(1, laneEnds.length);
    return assigned.map((item) => ({ ...item, laneCount }));
  };

  return (
    <div className="calendar-workspace">
      <header className="calendar-page-header">
        <div>
          <nav className="calendar-breadcrumb" aria-label="Breadcrumb">
            <span>Dashboard</span><span>/</span><strong>Calendar</strong>
          </nav>
          <h1>Calendar</h1>
          <p>View appointments by day, week or month.</p>
        </div>
        <div className="calendar-header-actions">
          <form method="get" className="calendar-search">
            <Search size={16} aria-hidden="true" />
            <input name="q" defaultValue={props.query} placeholder="Search appointments" aria-label="Search appointments" />
            <input type="hidden" name="view" value={props.selectedView} />
            <input type="hidden" name="date" value={props.selectedDate} />
            {props.status && <input type="hidden" name="status" value={props.status} />}
            {props.serviceId && <input type="hidden" name="serviceId" value={props.serviceId} />}
            {props.customerId && <input type="hidden" name="customerId" value={props.customerId} />}
          </form>
          <Link href="/dashboard/bookings/new" className="calendar-add-button"><Plus size={17} /> Add booking</Link>
        </div>
      </header>

      <div className="calendar-toolbar">
        <div className="calendar-toolbar-date">
          <nav aria-label="Calendar navigation">
            <Link href={buildFilters(props, { date: props.previous })} aria-label="Previous period"><ChevronLeft size={18} /></Link>
            <Link href={buildFilters(props, { date: props.today })} className="calendar-today">Today</Link>
            <Link href={buildFilters(props, { date: props.next })} aria-label="Next period"><ChevronRight size={18} /></Link>
          </nav>
          <strong>{props.label}</strong>
        </div>
        <form method="get" className="calendar-view-filter">
          <label className="sr-only" htmlFor="calendar-view">Calendar view</label>
          <select id="calendar-view" name="view" defaultValue={props.selectedView} onChange={(event) => {
            const form = event.currentTarget.form;
            form?.requestSubmit();
          }}>
            <option value="day">Day view</option>
            <option value="week">Week view</option>
            <option value="month">Month view</option>
          </select>
          <input type="hidden" name="date" value={props.selectedDate} />
          {props.query && <input type="hidden" name="q" value={props.query} />}
          {props.status && <input type="hidden" name="status" value={props.status} />}
          {props.serviceId && <input type="hidden" name="serviceId" value={props.serviceId} />}
          {props.customerId && <input type="hidden" name="customerId" value={props.customerId} />}
        </form>
        <details className="calendar-filter">
          <summary><Filter size={16} /> Filters</summary>
          <form method="get" className="calendar-filter-popover">
            <input type="hidden" name="view" value={props.selectedView} />
            <input type="hidden" name="date" value={props.selectedDate} />
            {props.query && <input type="hidden" name="q" value={props.query} />}
            <label>Status<select name="status" defaultValue={props.status}><option value="">All statuses</option>{STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}</select></label>
            <label>Service<select name="serviceId" defaultValue={props.serviceId}><option value="">All services</option>{props.services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
            <label>Customer<select name="customerId" defaultValue={props.customerId}><option value="">All customers</option>{props.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
            <label>From<input type="date" name="startDate" defaultValue={props.startDate} /></label>
            <label>To<input type="date" name="endDate" defaultValue={props.endDate} /></label>
            <button type="submit" className="calendar-add-button">Apply filters</button>
          </form>
        </details>
      </div>

      <div className="calendar-content-grid">
        <aside className="calendar-info-panel">
          <section className="calendar-mini-card">
            <div className="calendar-mini-heading">
              <strong>{new Intl.DateTimeFormat("en-KE", { timeZone: props.timezone, month: "long", year: "numeric" }).format(new Date(`${miniStart}T12:00:00Z`))}</strong>
              <nav>
                <Link href={buildFilters(props, { date: nextMonth(props.selectedDate, -1) })} aria-label="Previous month"><ChevronLeft size={15} /></Link>
                <Link href={buildFilters(props, { date: nextMonth(props.selectedDate, 1) })} aria-label="Next month"><ChevronRight size={15} /></Link>
              </nav>
            </div>
            <div className="calendar-mini-weekdays">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div>
            <div className="calendar-mini-grid">
              {miniCells.map((date, index) => date ? (
                <Link
                  key={date}
                  href={buildFilters(props, { date, view: "day" })}
                  className={[
                    date === props.today ? "is-today" : "",
                    date === props.selectedDate ? "is-selected" : "",
                    monthIndicatorDates.has(date) ? "has-appointment" : "",
                  ].filter(Boolean).join(" ")}
                  aria-label={date}
                >{Number(date.slice(-2))}</Link>
              ) : <span key={`blank-${index}`} />)}
            </div>
          </section>

          <section className="calendar-selected-date">
            <p>Selected date</p>
            <strong>{new Intl.DateTimeFormat("en-KE", { timeZone: props.timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date(`${props.selectedDate}T12:00:00Z`))}</strong>
            <span>{dateBookings.length} appointment{dateBookings.length === 1 ? "" : "s"} scheduled</span>
          </section>

          <section className="calendar-booking-panel">
            {selectedBooking ? (
              <>
                <div className="calendar-detail-heading">
                  <span className={`calendar-status-dot ${statusClass(selectedBooking.status)}`} />
                  <div><p>Appointment details</p><strong>{selectedBooking.customer.name}</strong></div>
                  <button type="button" aria-label="More booking options"><MoreHorizontal size={18} /></button>
                </div>
                <dl>
                  <div><dt><UserRound size={14} /> Customer</dt><dd>{selectedBooking.customer.name}<small>{selectedBooking.customer.phone}</small></dd></div>
                  <div><dt><CalendarDays size={14} /> Service</dt><dd>{selectedBooking.service.name}<small>{selectedBooking.service.durationMin} minutes</small></dd></div>
                  <div><dt><Clock3 size={14} /> Time</dt><dd>{formatTime(selectedBooking.startsAt, props.timezone)} – {formatTime(selectedBooking.endsAt, props.timezone)}</dd></div>
                </dl>
                <div className="calendar-status-row">
                  <span className={`calendar-status-pill ${statusClass(selectedBooking.status)}`}>{STATUS_LABEL[selectedBooking.status] ?? selectedBooking.status}</span>
                  <span>{selectedBooking.paymentStatus.replace("_", " ")}</span>
                </div>
                {selectedBooking.notes && <p className="calendar-notes">{selectedBooking.notes}</p>}
                <p className="calendar-reference">Reference <strong>{selectedBooking.id}</strong></p>
                <div className="calendar-detail-actions">
                  <Link href={`/dashboard/bookings/${selectedBooking.id}`}>View booking</Link>
                  {(props.role === "OWNER" || selectedBooking.status === "PENDING" || selectedBooking.status === "CONFIRMED") && (
                    <Link href={`/dashboard/bookings/${selectedBooking.id}`}>Edit / reschedule</Link>
                  )}
                  {selectedBooking.status !== "CANCELLED" && (
                    <Link href={`/dashboard/bookings/${selectedBooking.id}`} className="calendar-cancel-link">Cancel</Link>
                  )}
                </div>
              </>
            ) : (
              <div className="calendar-empty-detail">
                <CalendarDays size={24} />
                <strong>No appointment selected</strong>
                <p>Select an appointment in the calendar to view its details.</p>
              </div>
            )}
          </section>
        </aside>

        {props.selectedView === "month" ? (
          <section className="calendar-month-grid">
            <div className="calendar-month-weekdays">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div>
            <div className="calendar-month-cells">
              {Array(weekday(monthStart(props.selectedDate))).fill(null).map((_, index) => <div key={`blank-${index}`} className="calendar-month-empty" />)}
              {visibleDays.map((date) => {
                const items = props.bookings.filter((booking) => localParts(booking.startsAt, props.timezone).date === date);
                return (
                  <button
                    type="button"
                    key={date}
                    className={`calendar-month-cell ${date === props.selectedDate ? "is-selected" : ""}`}
                    onClick={() => setSelectedBookingId(items[0]?.id ?? null)}
                  >
                    <span className={date === props.today ? "is-today" : ""}>{Number(date.slice(-2))}</span>
                    {items.slice(0, 3).map((booking) => (
                      <Link
                        key={booking.id}
                        href={`/dashboard/bookings/${booking.id}`}
                        className={`calendar-month-event ${statusClass(booking.status)}`}
                        onClick={(event) => { event.stopPropagation(); setSelectedBookingId(booking.id); }}
                      >
                        {formatTime(booking.startsAt, props.timezone)} {booking.customer.name}
                      </Link>
                    ))}
                    {items.length > 3 && <small>+{items.length - 3} more</small>}
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="calendar-week-grid" aria-label={`${props.selectedView} appointment calendar`}>
            <div className="calendar-grid-header" style={{ gridTemplateColumns: `62px repeat(${visibleDays.length}, minmax(90px, 1fr))` }}>
              <div className="calendar-timezone">{props.tenantTimezone.replace("_", " ")}</div>
              {visibleDays.map((date) => (
                <Link
                  key={date}
                  href={buildFilters(props, { date, view: "day" })}
                  className={date === props.selectedDate ? "is-selected" : ""}
                >
                  <span>{new Intl.DateTimeFormat("en-KE", { timeZone: props.timezone, weekday: "short" }).format(new Date(`${date}T12:00:00Z`))}</span>
                  <strong className={date === props.today ? "is-today" : ""}>{Number(date.slice(-2))}</strong>
                </Link>
              ))}
            </div>
            <div className="calendar-grid-body">
              <div className="calendar-time-axis">
                {HOURS.map((hour) => <span key={hour} style={{ top: `${(hour - 8) * 80}px` }}>{hour === 12 ? "12 PM" : hour > 12 ? `${hour - 12} PM` : `${hour} AM`}</span>)}
              </div>
              <div className="calendar-day-columns" style={{ gridTemplateColumns: `repeat(${visibleDays.length}, minmax(90px, 1fr))` }}>
                {visibleDays.map((date) => (
                  <div className="calendar-day-column" key={date}>
                    {HOURS.map((hour) => <span className="calendar-hour-line" key={hour} style={{ top: `${(hour - 8) * 80}px` }} />)}
                    {layoutBookings(date).map(({ booking, lane, laneCount }) => {
                      const start = localParts(booking.startsAt, props.timezone).minute;
                      const end = localParts(booking.endsAt, props.timezone).minute;
                      const top = Math.max(0, ((start - 480) / 60) * 80);
                      const height = Math.max(38, ((Math.max(end, start + 30) - start) / 60) * 80);
                      return (
                        <button
                          type="button"
                          key={booking.id}
                          className={`calendar-appointment ${statusClass(booking.status)} ${selectedBookingId === booking.id ? "is-selected" : ""}`}
                          style={{ top: `${top}px`, height: `${height}px`, left: `calc(${lane * (100 / laneCount)}% + 3px)`, width: `calc(${100 / laneCount}% - 6px)` }}
                          onClick={() => setSelectedBookingId(booking.id)}
                        >
                          <strong>{booking.customer.name}</strong>
                          <span>{booking.service.name}</span>
                          <small>{formatTime(booking.startsAt, props.timezone)} – {formatTime(booking.endsAt, props.timezone)}</small>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
