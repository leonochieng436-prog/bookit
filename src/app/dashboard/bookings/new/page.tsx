import Link from "next/link";
import { requireTenant } from "@/lib/auth";
import { db } from "@/lib/db";
import { todayStr } from "@/lib/time";
import ManualBookingForm from "../ManualBookingForm";

export default async function NewBooking({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const { tid, tenant } = await requireTenant();
  const query = (await searchParams).customer?.trim().slice(0, 100) ?? "";
  const [customers, services] = await Promise.all([
    db.customer.findMany({ where: { tenantId: tid, ...(query ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { phone: { contains: query } }] } : {}) }, select: { id: true, name: true, phone: true }, orderBy: { name: "asc" }, take: 100 }),
    db.service.findMany({ where: { tenantId: tid, active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const customerCount = await db.customer.count({ where: { tenantId: tid, ...(query ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { phone: { contains: query } }] } : {}) } });
  return <div>
    <Link href="/dashboard/bookings" className="text-sm font-semibold underline">Back to bookings</Link>
    <h1 className="mt-3">Create booking</h1>
    <p className="mt-1 text-sm text-muted">Choose a customer, service and time that fits the business schedule.</p>
    <form method="get" className="mt-5 flex flex-wrap items-end gap-2">
      <label className="min-w-[220px] flex-1">Find customer<input name="customer" defaultValue={query} placeholder="Search name or phone" className="form-control mt-1 w-full" /></label>
      <button className="button-primary">Search</button>
    </form>
    <div className="mt-5"><ManualBookingForm customers={customers} services={services} today={todayStr(tenant.timezone)} /></div>
    {customerCount > customers.length && <p className="mt-2 text-xs text-muted">Showing {customers.length} of {customerCount} customers. Refine the search to find the right record.</p>}
  </div>;
}
