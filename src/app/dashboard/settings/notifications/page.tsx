import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { getEmailProviderStatus, getOrCreateNotificationPreferences } from "@/lib/notifications";
import { NotificationSettingsForm, NotificationTestButton } from "./NotificationSettingsForm";

export default async function NotificationSettingsPage() {
  const { tid, tenant } = await requireOwner();
  const preferences = await getOrCreateNotificationPreferences(tenant);
  const emailProvider = getEmailProviderStatus();
  const deliveryConfigured = {
    email: emailProvider.configured,
    whatsapp: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
  };
  const recent = await db.notificationLog.findMany({
    where: { tenantId: tid, status: "FAILED" },
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { errorMessage: true },
  });

  return <div className="notification-settings-page">
    <header><nav>Settings <span>/</span> Notifications</nav><h1>Notification settings</h1><p>Choose how and when your business receives booking updates.</p></header>
    <div className="notification-provider-status">
      <article className={deliveryConfigured.email ? "is-ready" : "is-unconfigured"}><span>Email delivery</span><strong>{deliveryConfigured.email ? `${emailProvider.label} configured` : "Provider setup required"}</strong>{!deliveryConfigured.email && <small>{emailProvider.setupMessage}</small>}</article>
      <article className={deliveryConfigured.whatsapp ? "is-ready" : "is-unconfigured"}><span>WhatsApp delivery</span><strong>{deliveryConfigured.whatsapp ? "Configured" : "Provider setup required"}</strong>{!deliveryConfigured.whatsapp && <small>Add Meta Cloud API credentials and approved templates.</small>}</article>
    </div>
    {recent[0]?.errorMessage && <p className="notification-last-failure">Latest delivery issue: {recent[0].errorMessage}</p>}
    <NotificationSettingsForm preferences={{
      email: preferences.email ?? "",
      whatsapp: preferences.whatsapp ?? "",
      timezone: preferences.timezone,
      dailySummaryTime: preferences.dailySummaryTime,
      includePending: preferences.includePending,
      dailySummaryEnabled: preferences.dailySummaryEnabled,
      emailBooking: preferences.emailBooking,
      whatsappBooking: preferences.whatsappBooking,
      emailReminder: preferences.emailReminder,
      whatsappReminder: preferences.whatsappReminder,
      emailDailySummary: preferences.emailDailySummary,
      whatsappDailySummary: preferences.whatsappDailySummary,
      emailStatusUpdates: preferences.emailStatusUpdates,
      whatsappStatusUpdates: preferences.whatsappStatusUpdates,
    }} />
    <section className="notification-tests"><div><h2>Test delivery</h2><p>Send a test to the contact details saved above.</p></div><div><NotificationTestButton channel="EMAIL" /><NotificationTestButton channel="WHATSAPP" /></div></section>
  </div>;
}
