import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { ShieldCheck, UsersRound } from "lucide-react";
import StaffForm from "./StaffForm";
import { removeStaff } from "./actions";

export default async function Staff() {
  const { tid } = await requireOwner();
  const members = await db.tenantMember.findMany({
    where: { tenantId: tid },
    include: { user: { select: { id: true, name: true, email: true, createdAt: true } } },
    orderBy: [{ role: "asc" }, { user: { name: "asc" } }],
  });
  return <div className="tenant-management-page tenant-staff-page">
    <header className="tenant-management-header"><div><p className="tenant-management-eyebrow">Workspace access</p><h1>Team members</h1><p>Manage who can access this business workspace.</p></div><span className="tenant-management-header-icon"><UsersRound size={20} /></span></header>
    <section className="tenant-management-panel tenant-staff-add"><div className="tenant-panel-heading"><div><p>Add access</p><h2>Invite an existing account</h2></div></div><StaffForm /></section>
    <div className="tenant-staff-note"><ShieldCheck size={16} /><p>Staff can manage bookings, customers and view services. Individual schedules and assignments are not supported.</p></div>
    <section className="tenant-management-panel tenant-staff-list">
      <div className="tenant-panel-heading"><div><p>Current access</p><h2>{members.length} team member{members.length === 1 ? "" : "s"}</h2></div></div>
      {members.map(({ id, role, user }) => {
        const initials = user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
        return <article key={id}><span className="tenant-staff-avatar">{initials}</span><div className="tenant-staff-person"><strong>{user.name}</strong><span>{user.email}</span></div><span className={`tenant-staff-role role-${role.toLowerCase()}`}>{role}</span>{role === "STAFF" && <form action={removeStaff}><input type="hidden" name="id" value={id} /><button>Remove access</button></form>}</article>;
      })}
    </section>
  </div>;
}
