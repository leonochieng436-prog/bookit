"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import BookitLogo from "@/components/BookitLogo";
import {
  BriefcaseBusiness,
  Bell,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesCombined,
  CreditCard,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelsTopLeft,
  Settings,
  UserRound,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { logout } from "../login/actions";
import { switchTenant } from "./actions";

type Membership = { id: string; name: string };
type Props = {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  tenantCategory: string | null;
  role: "OWNER" | "STAFF";
  userName: string;
  userEmail: string;
  memberships: Membership[];
  pendingBookings: number;
};

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  ownerOnly?: boolean;
  badge?: number;
};

export default function TenantSidebar(props: Props) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [tenantOpen, setTenantOpen] = useState(false);

  useEffect(() => {
    const preference = window.localStorage.getItem("bookit-sidebar-collapsed");
    setCollapsed(preference === "true");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      window.localStorage.setItem("bookit-sidebar-collapsed", String(!current));
      return !current;
    });
  };

  const groups: { label: string; items: NavItem[] }[] = [
    {
      label: "Overview",
      items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
    },
    {
      label: "Business management",
      items: [
        { href: "/dashboard/bookings", label: "Bookings", icon: CalendarCheck, badge: props.pendingBookings },
        { href: "/dashboard/calendar", label: "Calendar", icon: CalendarDays },
        { href: "/dashboard/customers", label: "Customers", icon: Users },
        { href: "/dashboard/services", label: "Services", icon: BriefcaseBusiness },
      ],
    },
    {
      label: "Website",
      items: [{ href: "/dashboard/website", label: "Website", icon: PanelsTopLeft, ownerOnly: true }],
    },
    {
      label: "Operations",
      items: [
        { href: "/dashboard/availability", label: "Business hours", icon: Clock, ownerOnly: true },
        { href: "/dashboard/staff", label: "Team members", icon: Users, ownerOnly: true },
      ],
    },
    {
      label: "Analytics",
      items: [
        { href: "/dashboard/payments", label: "Payments", icon: WalletCards, ownerOnly: true },
        { href: "/dashboard/reports", label: "Reports", icon: ChartNoAxesCombined, ownerOnly: true },
      ],
    },
    {
      label: "Notifications",
      items: [{ href: "/dashboard/notifications", label: "Notification history", icon: Bell, ownerOnly: true }],
    },
    {
      label: "Billing",
      items: [{ href: "/dashboard/subscription", label: "Subscription", icon: CreditCard, ownerOnly: true }],
    },
    {
      label: "Settings",
      items: [
        { href: "/dashboard/profile", label: "Business profile", icon: BriefcaseBusiness, ownerOnly: true },
        { href: "/dashboard/settings/notifications", label: "Notification settings", icon: Bell, ownerOnly: true },
        { href: "/dashboard/settings", label: "Account settings", icon: Settings },
      ],
    },
  ];

  const isActive = (href: string) => href === "/dashboard"
    ? pathname === "/dashboard"
    : href === "/dashboard/settings"
      ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);

  const initials = props.userName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return (
    <>
      <button type="button" className="tenant-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen}>
        <Menu size={19} />
      </button>
      {mobileOpen && <button type="button" className="tenant-sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <aside className={`tenant-sidebar ${collapsed ? "is-collapsed" : ""} ${mobileOpen ? "is-mobile-open" : ""}`} aria-label="Tenant dashboard navigation">
        <div className="tenant-sidebar-header">
          <div className="tenant-sidebar-brand-row">
            <BookitLogo href="/dashboard" label="Bookit dashboard" light className="tenant-sidebar-brand" />
            <button type="button" className="tenant-sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={18} /></button>
          </div>
          <button type="button" className="tenant-identity" onClick={() => setTenantOpen((open) => !open)} aria-expanded={tenantOpen}>
            <span className="tenant-identity-mark">{props.tenantName.slice(0, 1).toUpperCase()}</span>
            <span className="tenant-identity-copy"><strong>{props.tenantName}</strong><small>{props.tenantCategory || (props.role === "OWNER" ? "Business owner" : "Staff workspace")}</small></span>
            {props.memberships.length > 1 && <ChevronDown size={14} className="tenant-identity-chevron" />}
          </button>
          {tenantOpen && props.memberships.length > 1 && (
            <div className="tenant-switcher-popover">
              <p>Switch business</p>
              {props.memberships.map((membership) => (
                <form action={switchTenant} key={membership.id}>
                  <input type="hidden" name="tenantId" value={membership.id} />
                  <button type="submit" className={membership.id === props.tenantId ? "is-current" : ""}>{membership.name}{membership.id === props.tenantId && <span>Current</span>}</button>
                </form>
              ))}
              <Link href="/dashboard/profile">Business profile</Link>
            </div>
          )}
        </div>

        <nav className="tenant-sidebar-nav">
          {groups.map((group) => {
            const items = group.items.filter((item) => !item.ownerOnly || props.role === "OWNER");
            if (!items.length) return null;
            return (
              <section className="tenant-sidebar-group" key={group.label}>
                <p className="tenant-sidebar-group-label">{group.label}</p>
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`tenant-sidebar-item ${active ? "is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                    >
                      <Icon size={18} strokeWidth={1.8} />
                      <span>{item.label}</span>
                      {item.badge ? <b aria-label={`${item.badge} pending bookings`}>{item.badge}</b> : null}
                    </Link>
                  );
                })}
              </section>
            );
          })}
          <Link href={`/${props.tenantSlug}`} className="tenant-sidebar-public tenant-sidebar-item" title={collapsed ? "View public page" : undefined}>
            <PanelsTopLeft size={18} strokeWidth={1.8} />
            <span>View public page</span>
            <ChevronRight size={14} />
          </Link>
        </nav>

        <div className="tenant-sidebar-footer">
          <button type="button" className="tenant-collapse-button" onClick={toggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            <span>{collapsed ? "Expand" : "Collapse"}</span>
          </button>
          <div className="tenant-profile-wrap">
            {profileOpen && (
              <div className="tenant-profile-popover">
                <p>Account</p>
                <Link href="/dashboard/settings">My account</Link>
                <Link href="/dashboard/profile">Profile settings</Link>
                <form action={logout}><button type="submit"><LogOut size={14} /> Sign out</button></form>
              </div>
            )}
            <button type="button" className="tenant-profile" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen}>
              <span className="tenant-profile-avatar">{initials || <UserRound size={16} />}</span>
              <span className="tenant-profile-copy"><strong>{props.userName}</strong><small>{props.userEmail}</small></span>
              <ChevronDown size={14} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
