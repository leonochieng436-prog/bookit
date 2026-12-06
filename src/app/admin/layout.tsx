import type { Metadata } from "next";
import { adminLogout } from "./login/actions";
import AdminNav from "./AdminNav";
import { getPlatformSettings } from "@/lib/platform-settings";
import { getPlatformAdmin } from "@/lib/admin-auth";
import BookitLogo from "@/components/BookitLogo";
import "./admin.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getPlatformAdmin();
  if (!user) return children;
  const settings = await getPlatformSettings();
  const initials = user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <div className="admin-shell">
    <header className="admin-topbar">
      <BookitLogo href="/admin" label="Bookit platform dashboard" light className="admin-brand" />
      <div className="admin-user-tools">
        <div className="admin-user-avatar" aria-hidden="true">{initials}</div>
        <div className="admin-user-copy"><strong>{user.name}</strong><span>{user.email}</span></div>
        <span className={`admin-role-badge ${user.platformRole === "SUPER_ADMIN" ? "admin-role-super" : "admin-role-support"}`}>{user.platformRole.replace("_", " ")}</span>
        <form action={adminLogout}><button className="admin-logout">Log out</button></form>
      </div>
    </header>
    {settings.maintenanceMode && <div role="status" className="admin-maintenance-banner">{settings.maintenanceMessage}</div>}
    <div className="admin-layout-grid"><AdminNav /><main className="admin-main"><div className="admin-page-shell">{children}</div></main></div>
  </div>;
}
