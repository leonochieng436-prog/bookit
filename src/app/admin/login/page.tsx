import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import BookitLogo from "@/components/BookitLogo";
import AdminLoginForm from "./AdminLoginForm";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return <main className="admin-login-page">
    <aside className="admin-login-aside">
      <BookitLogo light className="admin-login-brand" />
      <div className="admin-login-message"><span className="admin-login-kicker">Platform administration</span><h2>Review businesses,<br /><em>users and bookings.</em></h2><p>Use this workspace to review platform activity and manage tenant access.</p><div className="admin-login-feature"><ShieldCheck size={17} aria-hidden="true" /><span>Admin sign-ins and actions are logged.</span></div></div>
      <div className="admin-login-orbit admin-orbit-one" /><div className="admin-login-orbit admin-orbit-two" />
      <span className="admin-login-aside-foot">Bookit platform administration</span>
    </aside>
    <section className="admin-login-main"><AdminLoginForm /><p className="admin-login-security"><ShieldCheck size={15} />Admin sign-ins and actions are recorded.</p></section>
  </main>;
}
