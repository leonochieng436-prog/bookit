"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Building2, CalendarDays, CreditCard, Flag, ScrollText, Settings2, ShieldCheck, Star, UsersRound } from "lucide-react";

const links = [
  { label: "Overview", href: "/admin", icon: Activity },
  { label: "Businesses", href: "/admin/businesses", icon: Building2 },
  { label: "Users", href: "/admin/users", icon: UsersRound },
  { label: "Bookings", href: "/admin/bookings", icon: CalendarDays },
  { label: "Audit logs", href: "/admin/audit", icon: ScrollText },
  { label: "Payments", href: "/admin/payments", icon: CreditCard },
  { label: "Platform settings", href: "/admin/settings", icon: Settings2 },
] as const;
const comingSoon = [
  { label: "Reviews", icon: Star },
  { label: "Complaints", icon: Flag },
];

export default function AdminNav() {
  const pathname = usePathname();
  return <nav aria-label="Platform administration" className="admin-sidebar">
    <p className="admin-nav-caption">Manage platform</p>
    <div className="admin-nav-links">{links.map(({ label, href, icon: Icon }) => {
      const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
      return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`admin-nav-link ${active ? "admin-nav-link-active" : ""}`}><Icon size={18} /><span>{label}</span></Link>;
    })}</div>
    <p className="admin-nav-caption admin-nav-caption-secondary">Not available yet</p>
    <div className="admin-nav-links admin-nav-disabled">{comingSoon.map(({ label, icon: Icon }) => <span key={label} aria-disabled="true" className="admin-nav-link"><Icon size={18} /><span>{label}</span><small>Soon</small></span>)}</div>
    <div className="admin-nav-foot"><ShieldCheck size={17} aria-hidden="true" />Every change is recorded in the audit trail.</div>
  </nav>;
}
