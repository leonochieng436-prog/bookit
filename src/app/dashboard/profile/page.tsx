import { requireOwner } from "@/lib/auth";
import { Building2 } from "lucide-react";
import ProfileForm from "./ProfileForm";
export default async function Profile() {
  const { tenant: t } = await requireOwner();
  return <div className="tenant-management-page">
    <header className="tenant-management-header">
      <div><p className="tenant-management-eyebrow">Business settings</p><h1>Business profile</h1><p>Update your public details and booking preferences.</p></div>
      <span className="tenant-management-header-icon"><Building2 size={20} /></span>
    </header>
    <ProfileForm t={{ name: t.name, slug: t.slug, description: t.description ?? "", category: t.category ?? "", city: t.city ?? "", phone: t.phone ?? "", email: t.email ?? "", whatsapp: t.whatsapp ?? "", instagram: t.instagram ?? "", timezone: t.timezone, slotMinutes: t.slotMinutes, minNoticeMinutes: t.minNoticeMinutes, autoConfirm: t.autoConfirm }} />
  </div>;
}
