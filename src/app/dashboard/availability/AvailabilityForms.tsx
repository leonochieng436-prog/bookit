"use client";

import { useActionState } from "react";
import { btn, input } from "@/lib/util";
import { addBlock, saveHours } from "./actions";

type Hours = { dayOfWeek: number; startMinute: number; endMinute: number };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const hhmm = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

export function HoursForm({ hours }: { hours: Hours[] }) {
  const [state, action, pending] = useActionState(saveHours, {});
  return <form action={action} className="availability-hours-form">
    <div className="availability-hours-labels"><span>Day</span><span>Opening time</span><span></span><span>Closing time</span></div>
    {DAYS.map((name, index) => {
      const day = (index + 1) % 7;
      const current = hours.find((item) => item.dayOfWeek === day);
      return <div key={day} className={`availability-day-row ${current ? "" : "is-closed"}`}>
        <label className="availability-day-name"><input type="checkbox" name={`open_${day}`} defaultChecked={!!current} /><span>{name}</span></label>
        <label className="sr-only" htmlFor={`start-${day}`}>{name} opens</label>
        <input id={`start-${day}`} type="time" name={`start_${day}`} defaultValue={hhmm(current?.startMinute ?? 480)} className={input} />
        <span className="availability-time-separator">to</span>
        <label className="sr-only" htmlFor={`end-${day}`}>{name} closes</label>
        <input id={`end-${day}`} type="time" name={`end_${day}`} defaultValue={hhmm(current?.endMinute ?? 1080)} className={input} />
        <span className="availability-day-state">{current ? "Open" : "Closed"}</span>
      </div>;
    })}
    {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    {state.ok && <p role="status" className="text-sm text-green-700">Business hours saved.</p>}
    <div className="availability-form-footer"><p>Appointments outside these hours won’t be available to customers.</p><button disabled={pending} className={btn}>{pending ? "Saving…" : "Save hours"}</button></div>
  </form>;
}

export function BlockTimeForm() {
  const [state, action, pending] = useActionState(addBlock, {});
  return <form action={action} className="availability-block-form">
    <label>Starts<input type="datetime-local" name="start" required className={input} /></label>
    <label>Ends<input type="datetime-local" name="end" required className={input} /></label>
    <label>Reason <span>(optional)</span><input name="reason" maxLength={100} placeholder="e.g. Public holiday" className={input} /></label>
    {state.error && <p role="alert" className="text-sm text-red-700 availability-form-message">{state.error}</p>}
    {state.ok && <p role="status" className="text-sm text-green-700 availability-form-message">Time blocked.</p>}
    <div className="availability-block-submit"><button disabled={pending} className={btn}>{pending ? "Adding block…" : "Add blocked time"}</button></div>
  </form>;
}
