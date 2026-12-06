import { PlatformRole } from "@prisma/client";
import { UsersRound } from "lucide-react";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { changePlatformRole } from "../actions";

export const metadata = { title: "Users", robots: { index: false, follow: false } };
const FilterSchema = z.object({ q: z.string().max(100).optional(), page: z.coerce.number().int().min(1).max(100000).optional() }).strict();

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const actor = await requirePlatformAdmin();
  const parsed = FilterSchema.safeParse(await searchParams);
  if (!parsed.success) throw new Error("Invalid user search filters.");
  const q = (parsed.data.q ?? "").trim();
  const page = parsed.data.page ?? 1;
  const where = q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }] } : {};
  const [users, total] = await Promise.all([
    db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20, include: { members: { include: { tenant: { select: { name: true } } } } } }),
    db.user.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / 20));
  return <div className="admin-page"><div className="admin-page-heading"><div><span className="admin-eyebrow">ACCESS DIRECTORY</span><h1>Users</h1><p>Manage platform access across tenant accounts.</p></div><div className="admin-count-chip"><UsersRound size={16} aria-hidden="true" />{total.toLocaleString()} accounts</div></div>
    <form className="admin-filter-bar"><label htmlFor="user-q" className="sr-only">Search users</label><input id="user-q" name="q" defaultValue={q} placeholder="Search name or email" /><button className="admin-primary-button">Search users</button></form>
    <div className="admin-table-frame"><table className="admin-table min-w-[900px] text-left text-sm"><thead><tr><th>Name</th><th>Email</th><th>Tenant memberships</th><th>Platform role</th><th>Created</th><th>Access</th></tr></thead><tbody>{users.length ? users.map((user) => <tr key={user.id}><td className="admin-table-primary">{user.name}</td><td>{user.email}</td><td>{user.members.map((member) => member.tenant.name).join(", ") || "—"}</td><td><span className={`admin-status-pill ${user.platformRole === "SUPER_ADMIN" ? "admin-pill-active" : "admin-pill-neutral"}`}>{user.platformRole.replace("_", " ").toLowerCase()}</span></td><td>{user.createdAt.toLocaleDateString()}</td><td>{actor.platformRole === "SUPER_ADMIN" ? <form action={changePlatformRole} className="admin-inline-role-form"><input type="hidden" name="userId" value={user.id} /><label className="sr-only" htmlFor={`role-${user.id}`}>Change role for {user.email}</label><select id={`role-${user.id}`} name="platformRole" defaultValue={user.platformRole}>{Object.values(PlatformRole).map((role) => <option key={role} value={role}>{role}</option>)}</select><button className="admin-small-button">Save</button></form> : <span className="admin-readonly-label">Read-only</span>}</td></tr>) : <tr><td colSpan={6} className="admin-empty-cell">No users match this search.</td></tr>}</tbody></table></div>
    <div className="admin-pagination"><span>Page <strong>{page}</strong> of {pages} <i />20 per page</span><div>{page > 1 && <a href={`/admin/users?q=${encodeURIComponent(q)}&page=${page - 1}`}>Previous</a>}{page < pages && <a href={`/admin/users?q=${encodeURIComponent(q)}&page=${page + 1}`}>Next</a>}</div></div>
    <p className="admin-subtle-note">Tenant members can reset their own password from the sign-in page. Platform administrators do not have a forced-reset action; 2FA is not enabled.</p>
  </div>;
}
