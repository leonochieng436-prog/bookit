"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { btn, input } from "@/lib/util";
import { createManualBooking } from "./actions";

type ServiceOption = { id: string; name: string };
type CustomerOption = { id: string; name: string; phone: string };
type Slot = { iso: string; label: string };

export default function ManualBookingForm({ customers, services, today }: { customers: CustomerOption[]; services: ServiceOption[]; today: string }) {
  const [state, action, pending] = useActionState(createManualBooking, {});
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!serviceId || !date) {
      setSlots([]);
      return;
    }
    let active = true;
    setLoading(true);
    setTime("");
    fetch(`/api/dashboard/slots?date=${date}&service=${serviceId}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load available times.");
        return response.json();
      })
      .then((result: { slots: Slot[] }) => { if (active) setSlots(result.slots); })
      .catch(() => { if (active) setSlots([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date, serviceId]);

  if (!customers.length || !services.length) return <div className="rounded-xl border bg-white p-5 text-sm">
    {!customers.length && <p>No customers are available yet. <Link className="font-semibold underline" href="/dashboard/customers">Add a customer first.</Link></p>}
    {!services.length && <p className="mt-2">There are no active services to book.</p>}
  </div>;

  return <form action={action} className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2">
    <label>Customer<select name="customerId" required className={input}>{customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.name} · {customer.phone}</option>)}</select></label>
    <label>Service<select name="serviceId" value={serviceId} onChange={(event) => setServiceId(event.target.value)} required className={input}>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>
    <label>Date<input type="date" name="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} required className={input} /></label>
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold">Available time</legend>
      <input type="hidden" name="time" value={time} />
      {loading ? <p className="mt-2 text-sm text-muted">Loading available times…</p> : slots.length === 0 ? <p className="mt-2 text-sm text-muted">No times available on this date.</p> :
        <div className="mt-2 grid grid-cols-3 gap-2">{slots.map((slot) => <button type="button" key={slot.iso} aria-pressed={time === slot.label} onClick={() => setTime(slot.label)} className={`min-h-10 rounded-lg border px-2 text-sm ${time === slot.label ? "border-ink bg-brand font-semibold" : ""}`}>{slot.label}</button>)}</div>}
    </fieldset>
    <label className="sm:col-span-2">Internal notes<textarea name="notes" rows={3} maxLength={1000} className={input} /></label>
    <p className="text-xs text-muted sm:col-span-2">This creates a confirmed appointment and marks payment as unpaid. Payment tracking is manual; Bookit does not collect payments.</p>
    {state.error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{state.error}</p>}
    {state.bookingId && <p role="status" className="text-sm text-green-700 sm:col-span-2">Booking created. <Link className="font-semibold underline" href={`/dashboard/bookings/${state.bookingId}`}>View details</Link></p>}
    <div><button disabled={pending || loading || !time} className={btn}>{pending ? "Creating…" : "Create booking"}</button></div>
  </form>;
}
