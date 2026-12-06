import { requirePlatformAdmin } from "@/lib/admin-auth";
import { getPlatformSettings } from "@/lib/platform-settings";
import { MPESA_TILL_NUMBER } from "@/lib/subscription-plans";
import { updatePlatformSettings } from "../actions";

export const metadata = { title: "Platform settings", robots: { index: false, follow: false } };

export default async function PlatformSettingsPage() {
  const actor = await requirePlatformAdmin("SUPER_ADMIN");
  const settings = await getPlatformSettings();
  return <div className="admin-page"><div className="admin-page-heading"><div><span className="admin-eyebrow">PLATFORM CONFIGURATION</span><h1>Settings</h1><p>Set the defaults and availability rules for Bookit.</p></div><div className="admin-settings-lock"><span aria-hidden="true">●</span>SUPER ADMIN</div></div>
    <form action={updatePlatformSettings} className="admin-settings-form">
      <div className="admin-settings-intro"><h2>General settings</h2><p>These values guide new business accounts and platform communications.</p></div>
      <label className="block text-sm font-semibold">Platform name<input name="platformName" required minLength={2} maxLength={80} defaultValue={settings.platformName} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
      <label className="block text-sm font-semibold">Support email<input name="supportEmail" type="email" maxLength={254} defaultValue={settings.supportEmail} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
      <label className="block text-sm font-semibold">Manual subscription payment instructions<textarea name="manualPaymentInstructions" required minLength={10} maxLength={2000} defaultValue={settings.manualPaymentInstructions} className="mt-1 min-h-32 w-full rounded-lg border p-3" /><span className="mt-1 block font-normal text-slate-600">Tenants see this with the M-Pesa Till {MPESA_TILL_NUMBER} steps before submitting a payment reference. Bookit does not process payments.</span></label>
      <label className="block text-sm font-semibold">Default timezone<input name="defaultTimezone" required maxLength={100} defaultValue={settings.defaultTimezone} placeholder="Africa/Nairobi" className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
      <label className="block text-sm font-semibold">Default slot interval (minutes)<input name="defaultSlotInterval" type="number" min={5} max={240} step={1} required defaultValue={settings.defaultSlotInterval} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
      <label className="block text-sm font-semibold">Default business hours (JSON)<textarea name="defaultBusinessHours" required maxLength={5000} defaultValue={JSON.stringify(settings.defaultBusinessHours, null, 2)} className="mt-1 min-h-52 w-full rounded-lg border p-3 font-mono text-xs" /><span className="mt-1 block font-normal text-slate-600">Use an array of dayOfWeek (0–6), startMinute and endMinute values.</span></label>
      <fieldset className="admin-settings-availability"><legend>Platform availability</legend><input type="hidden" name="registrationOpen" value="false" /><label><input name="registrationOpen" type="checkbox" value="true" defaultChecked={settings.registrationOpen} />Allow new business registrations</label><input type="hidden" name="maintenanceMode" value="false" /><label><input name="maintenanceMode" type="checkbox" value="true" defaultChecked={settings.maintenanceMode} />Show maintenance banner in admin panel</label></fieldset>
      <label className="block text-sm font-semibold">Maintenance banner message<input name="maintenanceMessage" required minLength={2} maxLength={300} defaultValue={settings.maintenanceMessage} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
      {actor.platformRole === "SUPER_ADMIN" && <div className="admin-settings-footer"><span>Changes are recorded in the platform audit trail.</span><button className="admin-primary-button">Save settings</button></div>}
    </form>
  </div>;
}
