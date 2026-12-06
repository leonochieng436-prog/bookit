import Link from "next/link";
import { TenantStatus } from "@prisma/client";
import { Building2 } from "lucide-react";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";

export const metadata = { title: "Businesses", robots: { index: false, follow: false } };
const FilterSchema = z.object({
  q: z.string().max(100).optional(),
  status: z.union([z.nativeEnum(TenantStatus), z.literal("")]).optional(),
  page: z.coerce.number().int().min(1).max(100000).optional(),
}).strict();

export default async function BusinessesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requirePlatformAdmin();
  const parsed = FilterSchema.safeParse(await searchParams);
  if (!parsed.success) throw new Error("Invalid business search filters.");
  const q = (parsed.data.q ?? "").trim();
  const page = parsed.data.page ?? 1;
  const status = parsed.data.status || undefined;
  const where = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { slug: { contains: q, mode: "insensitive" as const } }, { city: { contains: q, mode: "insensitive" as const } }, { members: { some: { role: "OWNER" as const, user: { email: { contains: q, mode: "insensitive" as const } } } } }] } : {}),
  };
  const [tenants, count] = await Promise.all([
    db.tenant.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20, include: { members: { where: { role: "OWNER" }, include: { user: { select: { email: true } } } }, _count: { select: { services: true, bookings: true } } } }),
    db.tenant.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(count / 20));
  return <div className="admin-page"><div className="admin-page-heading"><div><span className="admin-eyebrow">TENANT DIRECTORY</span><h1>Businesses</h1><p>Search, review and manage every business on Bookit.</p></div><div className="admin-count-chip"><BuildingIcon />{count.toLocaleString()} total</div></div>
    <form className="admin-filter-bar"><label className="sr-only" htmlFor="business-q">Search business, slug, city or owner email</label><input id="business-q" name="q" defaultValue={q} placeholder="Search business, slug, city or owner email" /><label className="sr-only" htmlFor="business-status">Filter by status</label><select id="business-status" name="status" defaultValue={status ?? ""}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option></select><button className="admin-primary-button">Search businesses</button></form>
    <div className="admin-table-frame"><table className="admin-table min-w-[1050px] text-left text-sm"><thead><tr>{["Business", "Slug", "Owner email", "City", "Status", "Created", "Services", "Bookings"].map((item) => <th key={item}>{item}</th>)}</tr></thead><tbody>{tenants.length ? tenants.map((tenant) => <tr key={tenant.id}><td><Link className="admin-table-primary" href={`/admin/businesses/${tenant.id}`}>{tenant.name}</Link></td><td><span className="admin-mono">{tenant.slug}</span></td><td>{tenant.members[0]?.user.email ?? "—"}</td><td>{tenant.city ?? "—"}</td><td><span className={`admin-status-pill ${tenant.status === "ACTIVE" ? "admin-pill-active" : "admin-pill-suspended"}`}>{tenant.status.toLowerCase()}</span></td><td>{tenant.createdAt.toLocaleDateString()}</td><td>{tenant._count.services}</td><td>{tenant._count.bookings}</td></tr>) : <tr><td colSpan={8} className="admin-empty-cell">No businesses match this search.</td></tr>}</tbody></table></div>
    <Pagination page={page} pages={pages} q={q} status={status ?? ""} />
  </div>;
}

function Pagination({ page, pages, q, status }: { page: number; pages: number; q: string; status: string }) {
  const href = (next: number) => `/admin/businesses?${new URLSearchParams({ q, status, page: String(next) })}`;
  return <div className="admin-pagination"><span>Page <strong>{page}</strong> of {pages} <i />20 per page</span><div>{page > 1 && <Link href={href(page - 1)}>Previous</Link>}{page < pages && <Link href={href(page + 1)}>Next</Link>}</div></div>;
}

function BuildingIcon() {
  return <Building2 size={16} aria-hidden="true" />;
}
