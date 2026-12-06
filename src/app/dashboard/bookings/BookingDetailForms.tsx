"use client";

import { useActionState, useEffect, useState } from "react";
import { btn, input } from "@/lib/util";
import { rescheduleBooking, updateBooking } from "./actions";

type Slot = { iso: string; label: string };

export default function BookingDetailForms({ booking, date, time, serviceId, timezone, canManagePayments }: {
  booking: { id: string; status: string; paymentStatus: string; notes: string | null };
  date: string;
  time: string;
  serviceId: string;
  timezone: string;
  canManagePayments: boolean;
}) {
  const [updateState, updateAction, updating] = useActionState(updateBooking, {});
  const [scheduleState, scheduleAction, scheduling] = useActionState(rescheduleBooking, {});
  const [selectedDate, setSelectedDate] = useState(date);
  const [selectedTime, setSelectedTime] = useState(time);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/dashboard/slots?date=${selectedDate}&service=${serviceId}&booking=${booking.id}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load available times.");
        return response.json();
      })
      .then((result: { slots: Slot[] }) => {
        if (!active) return;
        setSlots(result.slots);
        setSelectedTime((current) => result.slots.some((slot) => slot.label === current) ? current : "");
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [booking.id, selectedDate, serviceId]);

  return <div className="grid gap-6 lg:grid-cols-2">
    <form action={updateAction} className="grid content-start gap-3 rounded-xl border bg-white p-5">
      <input type="hidden" name="id" value={booking.id} />
      <h2>Booking status and notes</h2>
      <label>Status<select name="status" defaultValue={booking.status} className={input}>{["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"].map((status) => <option key={status}>{status}</option>)}</select></label>
      <label>Payment status{!canManagePayments && <input type="hidden" name="paymentStatus" value={booking.paymentStatus} />}<select name={canManagePayments ? "paymentStatus" : undefined} defaultValue={booking.paymentStatus} disabled={!canManagePayments} className={input}>{["NOT_REQUIRED", "UNPAID", "PAID", "REFUNDED"].map((status) => <option key={status}>{status}</option>)}</select><span className="mt-1 block text-xs text-muted">{canManagePayments ? "Manual tracking only; Bookit does not collect payments." : "Only an owner can update payment status."}</span></label>
      <label>Internal notes<textarea name="notes" rows={4} maxLength={1000} defaultValue={booking.notes ?? ""} className={input} /></label>
      {updateState.error && <p role="alert" className="text-sm text-red-700">{updateState.error}</p>}
      {updateState.ok && <p role="status" className="text-sm text-green-700">Booking updated.</p>}
      <div><button disabled={updating} className={btn}>{updating ? "Saving…" : "Save booking"}</button></div>
    </form>

    <form action={scheduleAction} className="grid content-start gap-3 rounded-xl border bg-white p-5">
      <input type="hidden" name="id" value={booking.id} />
      <h2>Reschedule appointment</h2>
      <label>Date<input type="date" name="date" min={date} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className={input} /></label>
      <input type="hidden" name="time" value={selectedTime} />
      <fieldset className="min-w-0">
        <legend className="text-sm font-semibold">Available times</legend>
        {loading ? <p className="mt-2 text-sm text-muted">Loading available times…</p> : slots.length === 0 ? <p className="mt-2 text-sm text-muted">No available times on this date.</p> :
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map((slot) => <button key={slot.iso} type="button" aria-pressed={selectedTime === slot.label} onClick={() => setSelectedTime(slot.label)} className={`min-h-10 rounded-lg border px-2 text-sm ${selectedTime === slot.label ? "border-ink bg-brand font-semibold" : ""}`}>{slot.label}</button>)}</div>}
      </fieldset>
      {scheduleState.error && <p role="alert" className="text-sm text-red-700">{scheduleState.error}</p>}
      {scheduleState.ok && <p role="status" className="text-sm text-green-700">Appointment rescheduled.</p>}
      <div><button disabled={scheduling || !selectedTime || !["PENDING", "CONFIRMED"].includes(booking.status)} className={btn}>{scheduling ? "Rescheduling…" : "Confirm new time"}</button></div>
      <p className="text-xs text-muted">Times shown in this business&apos;s timezone ({timezone}). Availability is checked again when saving.</p>
    </form>
  </div>;
}
