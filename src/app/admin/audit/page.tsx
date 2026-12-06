import Link from "next/link";
import { z } from "zod";
import { Download, ShieldCheck } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { isDateString } from "@/lib/time";

export const metadata = { title: "Audit logs", robots: { index: false, follow: false } };
const FilterSchema = z.object({
  q: z.string().max(100).optional(),
  tenant: z.union([z.string().cuid(), z.literal("")]).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  page: z.coerce.number().int().min(1).max(100000).optional(),
}).strict();

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string; tenant?: string; from?: string; to?: string; page?: string }> }) {
  const actor = await requirePlatformAdmin();
  const parsed = FilterSchema.safeParse(await searchParams);
  if (!parsed.success) throw new Error("Invalid audit filters.");
  const params = parsed.data;
  const q = (params.q ?? "").trim();
  const tenantId = params.tenant ?? "";
  const from = params.from ?? "";
  const to = params.to ?? "";
  if (from && !isDateString(from) || to && !isDateString(to)) throw new Error("Invalid audit date filter.");
  if (from && to && to < from) throw new Error("The end date must not precede the start date.");
  const createdAt = from || to ? { ...(from ? { gte: new Date(`${from}T00:00:00Z`) } : {}), ...(to ? { lt: new Date(new Date(`${to}T00:00:00Z`).getTime() + 86400000) } : {}) } : undefined;
  const page = params.page ?? 1;
  const where = {
    ...(tenantId ? { tenantId } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(q ? { OR: [{ action: { contains: q, mode: "insensitive" as const } }, { actor: { email: { contains: q, mode: "insensitive" as const } } }, { tenant: { name: { contains: q, mode: "insensitive" as const } } }] } : {}),
  };
  const [logs, total, tenants] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 25, take: 25, include: { actor: { select: { name: true, email: true } }, tenant: { select: { name: true } } } }),
    db.auditLog.count({ where }),
    db.tenant.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / 25));
  const csvQuery = new URLSearchParams(Object.entries({ q, tenant: tenantId, from, to }).filter((entry): entry is [string, string] => !!entry[1]));
  return <div className="admin-page"><div className="admin-page-heading"><div><span className="admin-eyebrow">SECURITY &amp; GOVERNANCE</span><h1>Audit logs</h1><p>Append-only records of platform access and changes.</p></div>{actor.platformRole === "SUPER_ADMIN" && <a href={`/api/admin/audit.csv?${csvQuery}`} className="admin-secondary-button"><Download size={16} />Export CSV</a>}</div>
    <div className="admin-audit-notice"><ShieldCheck size={17} /><span>Audit records are immutable. CSV exports are limited to 10,000 matching rows.</span></div>
    <form className="admin-filter-bar admin-filter-wrap"><label className="sr-only" htmlFor="audit-q">Actor or action</label><input id="audit-q" name="q" defaultValue={q} placeholder="Actor email or action" /><label className="sr-only" htmlFor="audit-tenant">Business</label><select id="audit-tenant" name="tenant" defaultValue={tenantId}><option value="">All businesses</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}</select><label className="sr-only" htmlFor="audit-from">From</label><input id="audit-from" type="date" name="from" defaultValue={from} /><label className="sr-only" htmlFor="audit-to">To</label><input id="audit-to" type="date" name="to" defaultValue={to} /><button className="admin-primary-button">Apply filters</button></form>
    <div className="admin-table-frame"><table className="admin-table min-w-[900px] text-left text-sm"><thead><tr><th>Date</th><th>Actor</th><th>Action</th><th>Entity</th><th>Business</th><th>Reason</th></tr></thead><tbody>{logs.length ? logs.map((log) => <tr key={log.id}><td>{log.createdAt.toLocaleString()}</td><td>{log.actor?.email ?? "Unknown"}</td><td><span className="admin-audit-action">{log.action.toLowerCase().replaceAll("_", " ")}</span></td><td>{log.entity}{log.entityId ? ` · ${log.entityId}` : ""}</td><td>{log.tenant?.name ?? "—"}</td><td className="max-w-64 whitespace-normal">{log.reason ?? "—"}</td></tr>) : <tr><td colSpan={6} className="admin-empty-cell">No audit records match these filters.</td></tr>}</tbody></table></div>
    <div className="admin-pagination"><span>Page <strong>{page}</strong> of {pages} · {total.toLocaleString()} records</span><div>{page > 1 && <Link href={auditUrl(params, page - 1)}>Previous</Link>}{page < pages && <Link href={auditUrl(params, page + 1)}>Next</Link>}</div></div>
  </div>;
}

function auditUrl(params: { q?: string; tenant?: string; from?: string; to?: string }, page: number) {
  return `/admin/audit?${new URLSearchParams(Object.entries({ ...params, page: String(page) }).filter((entry): entry is [string, string] => !!entry[1]))}`;
}
