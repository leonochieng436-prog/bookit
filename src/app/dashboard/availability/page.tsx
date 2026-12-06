import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fmtDate, fmtTime } from "@/lib/time";
import { removeBlock } from "./actions";
import { BlockTimeForm, HoursForm } from "./AvailabilityForms";
import { CalendarDays, Clock3 } from "lucide-react";
export default async function Availability() {
  const { tid, tenant } = await requireOwner();
  const tz = tenant.timezone;
  const [hours, blocks] = await Promise.all([
    db.businessHours.findMany({ where: { tenantId: tid }, orderBy: { dayOfWeek: "asc" } }),
    db.blockedTime.findMany({
      where: { tenantId: tid, endsAt: { gte: new Date() } },
      orderBy: { startsAt: "asc" },
      take: 100,
    }),
  ]);
  const openDays = hours.length;
  const timeFormatter = new Intl.DateTimeFormat("en", { timeZone: tz, timeZoneName: "short" });
  const timezoneLabel = timeFormatter.format(new Date()).split(", ").pop() ?? tz;

  return (
    <div className="availability-page">
      <header className="availability-header">
        <div>
          <nav className="availability-breadcrumb" aria-label="Breadcrumb"><span>Business operations</span><span>/</span><strong>Availability</strong></nav>
          <h1>Business hours</h1>
          <p>Set your regular weekly schedule and manage one-off time away.</p>
        </div>
        <div className="availability-timezone"><Clock3 size={17} aria-hidden="true" /><div><small>Business timezone</small><strong>{tz}</strong></div><b>{timezoneLabel}</b></div>
      </header>

      <div className="availability-summary">
        <article><span>Weekly schedule</span><strong>{openDays} <small>days open</small></strong></article>
        <article><span>Upcoming time off</span><strong>{blocks.length} <small>blocked periods</small></strong></article>
      </div>

      <section className="availability-section">
        <div className="availability-section-heading">
          <div><div><h2>Regular hours</h2><p>Choose the days you accept appointments and set your opening times.</p></div></div>
          <span className="availability-section-note">Times shown in {tz}</span>
        </div>
        <HoursForm hours={hours.map(({ dayOfWeek, startMinute, endMinute }) => ({ dayOfWeek, startMinute, endMinute }))} />
      </section>

      <section className="availability-section availability-timeoff-section">
        <div className="availability-section-heading">
          <div><div><h2>Block time off</h2><p>Prevent customers from booking during holidays, breaks or other unavailable periods.</p></div></div>
        </div>
        <BlockTimeForm />
        <div className="availability-upcoming">
          <div className="availability-upcoming-heading"><h3>Upcoming blocks</h3><span>{blocks.length} scheduled</span></div>
          {blocks.length === 0 ? (
            <div className="availability-empty"><CalendarDays size={20} aria-hidden="true" /><p>No upcoming time off has been added.</p></div>
          ) : (
            <ul className="availability-block-list">
              {blocks.map((block) => (
                <li key={block.id}>
                  <span className="availability-block-date">{fmtDate(block.startsAt, tz)}</span>
                  <span className="availability-block-time">{fmtTime(block.startsAt, tz)} <span>to</span> {fmtDate(block.endsAt, tz)} {fmtTime(block.endsAt, tz)}</span>
                  <span className="availability-block-reason">{block.reason || "Unavailable"}</span>
                  <form action={removeBlock}><input type="hidden" name="id" value={block.id} /><button type="submit" aria-label={`Remove blocked time ${fmtDate(block.startsAt, tz)}`}>Remove</button></form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
