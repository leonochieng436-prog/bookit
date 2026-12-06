import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { editTenantSlug, reactivateTenant, suspendTenant } from "../../actions";
import RevealContacts from "../RevealContacts";

export const metadata = { title: "Business details", robots: { index: false, follow: false } };

export default async function BusinessDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePlatformAdmin();
  const id = z.string().cuid().safeParse((await params).id);
  if (!id.success) notFound();
  const tenant = await db.tenant.findUnique({
    where: { id: id.data },
    include: {
      members: { include: { user: { select: { name: true, email: true } } } },
      services: { orderBy: { createdAt: "desc" }, take: 30, select: { id: true, name: true, active: true, priceKes: true, durationMin: true } },
      _count: { select: { services: true, bookings: true, customers: true } },
      bookings: { orderBy: { startsAt: "desc" }, take: 10, select: { id: true, startsAt: true, status: true, service: { select: { name: true } } } },
    },
  });
  if (!tenant) notFound();
  const isSuperAdmin = actor.platformRole === "SUPER_ADMIN";
  return <div className="admin-page admin-business-detail">
    <div className="admin-page-heading"><div><Link href="/admin/businesses" className="admin-back-link">← All businesses</Link><div className="admin-detail-title"><h1>{tenant.name}</h1><span className={`admin-status-pill ${tenant.status === "ACTIVE" ? "admin-pill-active" : "admin-pill-suspended"}`}>{tenant.status.toLowerCase()}</span></div><p><span className="admin-mono">{tenant.slug}</span><i />Joined {tenant.createdAt.toLocaleDateString()}</p></div><div className="admin-detail-badge">BUSINESS PROFILE</div></div>
    <section className="admin-detail-stats">{[["Services", tenant._count.services], ["Bookings", tenant._count.bookings], ["Customers", tenant._count.customers]].map(([label, count]) => <div key={label} className="admin-detail-stat"><span>{label}</span><strong>{count}</strong></div>)}</section>
    <section className="admin-detail-grid"><div className="admin-panel"><div className="admin-panel-heading"><div><span className="admin-eyebrow">PUBLIC PROFILE</span><h2>Business details</h2></div></div><dl className="admin-detail-list"><Item label="Name" value={tenant.name} /><Item label="Slug" value={tenant.slug} /><Item label="City" value={tenant.city ?? "—"} /><Item label="Timezone" value={tenant.timezone} /><Item label="Business email" value={tenant.email ?? "—"} /><Item label="Business phone" value={tenant.phone ?? "—"} />{tenant.status === "SUSPENDED" && <Item label="Suspension reason" value={tenant.suspendReason ?? "—"} />}</dl></div>
      <div className="admin-panel"><div className="admin-panel-heading"><div><span className="admin-eyebrow">ACCOUNT ACCESS</span><h2>Owners and staff</h2></div></div><ul className="admin-member-list">{tenant.members.map((member) => <li key={member.id}><span className="admin-member-avatar" aria-hidden="true">{member.user.name.slice(0, 1).toUpperCase()}</span><span className="admin-member-copy"><strong>{member.user.name}</strong><small>{member.user.email}</small></span><span className="admin-member-role">{member.role.toLowerCase()}</span></li>)}</ul></div></section>
    {isSuperAdmin && <section className="grid gap-4 lg:grid-cols-2">
      <form action={editTenantSlug} className="admin-panel admin-business-action"><h2>Change public slug</h2><p>Existing shared links will use the new address.</p><input type="hidden" name="tenantId" value={tenant.id} /><label>Slug<input name="slug" required minLength={2} maxLength={40} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={tenant.slug} /></label><button className="admin-primary-button">Save slug</button></form>
      <div className="admin-panel admin-business-action"><h2>Business status</h2>{tenant.status === "ACTIVE" ? <form action={suspendTenant}><input type="hidden" name="tenantId" value={tenant.id} /><label>Suspension reason<textarea name="reason" required minLength={8} maxLength={500} /></label><button className="admin-danger-button">Suspend business</button></form> : <form action={reactivateTenant}><input type="hidden" name="tenantId" value={tenant.id} /><button className="admin-primary-button">Reactivate business</button></form>}</div>
    </section>}
    <section className="admin-table-frame"><div className="admin-panel-heading"><div><span className="admin-eyebrow">SERVICE MENU</span><h2>Services <small>({tenant._count.services})</small></h2></div></div><div className="overflow-x-auto"><table className="admin-table min-w-[520px] text-left text-sm"><thead><tr><th>Service</th><th>Duration</th><th>Price (KES)</th><th>Active</th></tr></thead><tbody>{tenant.services.map((service) => <tr key={service.id}><td className="admin-table-primary">{service.name}</td><td>{service.durationMin} min</td><td>{service.priceKes.toLocaleString()}</td><td>{service.active ? "Yes" : "No"}</td></tr>)}</tbody></table></div></section>
    <section className="admin-table-frame"><div className="admin-panel-heading"><div><span className="admin-eyebrow">RECENT ACTIVITY</span><h2>Recent bookings <small>(customer details hidden)</small></h2></div></div><div className="overflow-x-auto"><table className="admin-table min-w-[520px] text-left text-sm"><thead><tr><th>Service</th><th>Start</th><th>Status</th></tr></thead><tbody>{tenant.bookings.map((booking) => <tr key={booking.id}><td className="admin-table-primary">{booking.service.name}</td><td>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: tenant.timezone }).format(booking.startsAt)} <span className="text-slate-500">({tenant.timezone})</span></td><td>{booking.status}</td></tr>)}{tenant.bookings.length === 0 && <tr><td colSpan={3} className="admin-empty-cell">No bookings yet.</td></tr>}</tbody></table></div></section>
    {isSuperAdmin && <RevealContacts tenantId={tenant.id} />}
  </div>;
}

function Item({ label, value }: { label: string; value: string }) {
  return <div className="admin-detail-item"><dt>{label}</dt><dd>{value}</dd></div>;
}
