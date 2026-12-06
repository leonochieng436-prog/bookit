"use client";

import { useActionState } from "react";
import { saveNotificationSettings, sendTestNotification } from "./actions";

type Preferences = {
  email: string;
  whatsapp: string;
  timezone: string;
  dailySummaryTime: string;
  includePending: boolean;
  dailySummaryEnabled: boolean;
  emailBooking: boolean;
  whatsappBooking: boolean;
  emailReminder: boolean;
  whatsappReminder: boolean;
  emailDailySummary: boolean;
  whatsappDailySummary: boolean;
  emailStatusUpdates: boolean;
  whatsappStatusUpdates: boolean;
};

export function NotificationSettingsForm({ preferences }: { preferences: Preferences }) {
  const [state, action, pending] = useActionState(saveNotificationSettings, {});
  return <form action={action} className="notification-settings-form">
    <section>
      <div className="notification-preference-heading"><div><h2>Email notifications</h2><p>Choose which email alerts to send to your business inbox.</p></div><span className="notification-channel-label">EMAIL</span></div>
      <label className="notification-contact">Notification email<input type="email" name="email" defaultValue={preferences.email} placeholder="you@business.com" /></label>
      <div className="notification-toggle-grid">
        <label><input type="checkbox" name="emailBooking" defaultChecked={preferences.emailBooking} /> New bookings</label>
        <label><input type="checkbox" name="emailReminder" defaultChecked={preferences.emailReminder} /> 30-minute reminders</label>
        <label><input type="checkbox" name="emailDailySummary" defaultChecked={preferences.emailDailySummary} /> Daily schedule</label>
        <label><input type="checkbox" name="emailStatusUpdates" defaultChecked={preferences.emailStatusUpdates} /> Booking status changes</label>
      </div>
    </section>
    <section>
      <div className="notification-preference-heading"><div><h2>WhatsApp notifications</h2><p>Messages use approved Meta templates for business-initiated notifications.</p></div><span className="notification-channel-label">WHATSAPP</span></div>
      <label className="notification-contact">WhatsApp number<input type="tel" name="whatsapp" defaultValue={preferences.whatsapp} placeholder="+254 712 345 678" /></label>
      <div className="notification-toggle-grid">
        <label><input type="checkbox" name="whatsappBooking" defaultChecked={preferences.whatsappBooking} /> New bookings</label>
        <label><input type="checkbox" name="whatsappReminder" defaultChecked={preferences.whatsappReminder} /> 30-minute reminders</label>
        <label><input type="checkbox" name="whatsappDailySummary" defaultChecked={preferences.whatsappDailySummary} /> Daily schedule</label>
        <label><input type="checkbox" name="whatsappStatusUpdates" defaultChecked={preferences.whatsappStatusUpdates} /> Booking status changes</label>
      </div>
    </section>
    <section>
      <div className="notification-preference-heading"><div><h2>Daily schedule</h2><p>Schedule summaries in the selected timezone. Times are local to your business.</p></div></div>
      <div className="notification-summary-settings">
        <label className="notification-toggle"><input type="checkbox" name="dailySummaryEnabled" defaultChecked={preferences.dailySummaryEnabled} /> Enable daily appointment summaries</label>
        <label>Delivery time<input type="time" name="dailySummaryTime" defaultValue={preferences.dailySummaryTime} required /></label>
        <label>Timezone<input name="timezone" defaultValue={preferences.timezone} required /></label>
        <label className="notification-toggle"><input type="checkbox" name="includePending" defaultChecked={preferences.includePending} /> Include pending bookings</label>
      </div>
    </section>
    {state.error && <p role="alert" className="notification-action-error">{state.error}</p>}
    {state.ok && <p role="status" className="notification-action-success">Notification preferences saved.</p>}
    <div className="notification-form-actions"><button type="submit" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button></div>
  </form>;
}

export function NotificationTestButton({ channel }: { channel: "EMAIL" | "WHATSAPP" }) {
  const [state, action, pending] = useActionState(sendTestNotification, {});
  return <form action={action} className="notification-test-form">
    <input type="hidden" name="channel" value={channel} />
    <button type="submit" disabled={pending}>{pending ? "Sending…" : `Send test ${channel === "EMAIL" ? "email" : "WhatsApp"}`}</button>
    {state.error && <p role="alert">{state.error}</p>}
    {state.ok && <p role="status">Test notification queued. Check notification history for delivery status.</p>}
  </form>;
}
