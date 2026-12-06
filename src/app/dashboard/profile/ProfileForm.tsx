"use client";
import { useActionState } from "react";
import { saveProfile } from "./actions";
import { btn, input } from "@/lib/util";
type T = Record<string, string | number | boolean>;
export default function ProfileForm({ t }: { t: T }) {
  const [st, action, pending] = useActionState(saveProfile, {} as { error?: string; ok?: boolean });
  const field = (n: string, l: string, type = "text") => <label key={n}>{l}<input name={n} type={type} defaultValue={String(t[n])} className={input} /></label>;
  return <form action={action} className="tenant-settings-form">
    <section>
      <div className="tenant-settings-section-heading"><div><p>Public page</p><h2>Business information</h2></div></div>
      <div className="tenant-settings-grid">
        {field("name", "Business name")}
        {field("category", "Category")}
        {field("city", "City")}
        {field("phone", "Phone")}
        {field("whatsapp", "WhatsApp number")}
        {field("email", "Public email", "email")}
        {field("instagram", "Instagram URL")}
        <label>Public page link<input name="slug" value={String(t.slug)} readOnly className={input} /><small>This link is fixed to protect existing customer links.</small></label>
        <label className="tenant-settings-span">About<textarea name="description" rows={4} defaultValue={String(t.description)} className={input} /></label>
      </div>
    </section>
    <section>
      <div className="tenant-settings-section-heading"><div><p>Scheduling</p><h2>Booking preferences</h2></div></div>
      <div className="tenant-settings-grid">
        <label>Business timezone<select name="timezone" defaultValue={String(t.timezone)} className={input}><option value="Africa/Nairobi">Africa/Nairobi (EAT)</option><option value="Africa/Kampala">Africa/Kampala (EAT)</option><option value="Africa/Dar_es_Salaam">Africa/Dar_es_Salaam (EAT)</option><option value="UTC">UTC</option><option value="Europe/London">Europe/London</option><option value="America/New_York">America/New_York</option></select></label>
        <label>Slot interval<select name="slotMinutes" defaultValue={String(t.slotMinutes)} className={input}><option>15</option><option>30</option><option>60</option></select></label>
        <label>Minimum notice (minutes)<input name="minNoticeMinutes" type="number" defaultValue={Number(t.minNoticeMinutes)} className={input} /></label>
        <label className="tenant-settings-toggle tenant-settings-span"><input type="checkbox" name="autoConfirm" defaultChecked={!!t.autoConfirm} /><span><strong>Confirm bookings automatically</strong><small>Otherwise, new bookings start as Pending.</small></span></label>
      </div>
    </section>
    {st.error && <p role="alert" className="tenant-settings-message is-error">{st.error}</p>}
    {st.ok && <p role="status" className="tenant-settings-message is-success">Business profile saved.</p>}
    <div className="tenant-settings-actions"><button disabled={pending} className={btn}>{pending ? "Saving…" : "Save changes"}</button></div>
  </form>;
}
