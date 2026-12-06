import Link from "next/link";
import { Plus, Search, UsersRound } from "lucide-react";
import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import { fmtDate } from "@/lib/time";
import CustomerForm from "./CustomerForm";

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { tid, tenant } = await requireTenant();
  const tenantTime = tenant.timezone;
  const params = await searchParams;
  const query = params.q?.trim().slice(0, 100) ?? "";
  const where = {
    tenantId: tid,
    ...(query ? { OR: [
      { name: { contains: query, mode: "insensitive" as const } },
      { phone: { contains: query } },
      { email: { contains: query, mode: "insensitive" as const } },
    ] } : {}),
  };
  const total = await db.customer.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / 100));
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1));
  const customers = await db.customer.findMany({
    where,
    include: {
      _count: { select: { bookings: true } },
      bookings: { orderBy: { startsAt: "desc" }, take: 1, select: { startsAt: true } },
    },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * 100,
    take: 100,
  });
  const pageUrl = (pageValue: number) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    next.set("page", String(pageValue));
    return `?${next.toString()}`;
  };

  return <div className="admin-customers">
    <header className="admin-page-header">
      <div>
        <p className="admin-page-eyebrow">Client management</p>
        <h1>Customers</h1>
        <p>Keep contacts, notes and booking history in one place.</p>
      </div>
      <a href="#add-customer" className="button-primary admin-add-button"><Plus size={17} /> Add customer</a>
    </header>

    <section className="customer-summary-grid" aria-label="Customer summary">
      <article className="customer-summary-card"><span className="customer-summary-icon"><UsersRound size={18} /></span><div><p>Total customers</p><strong>{total}</strong></div></article>
      <article className="customer-summary-card"><span className="customer-summary-icon"><UsersRound size={18} /></span><div><p>Showing now</p><strong>{customers.length}</strong></div></article>
    </section>

    <div className="customer-workspace-grid">
      <section className="customer-directory-panel">
        <div className="customer-panel-header">
          <div><p className="admin-page-eyebrow">{query ? "Search" : "Directory"}</p><h2>{query ? `${total} search result${total === 1 ? "" : "s"}` : "Customer directory"}</h2></div>
          <form className="customer-search" role="search">
            <label className="sr-only" htmlFor="customer-search">Search customers</label>
            <Search size={15} />
            <input id="customer-search" name="q" defaultValue={query} placeholder="Search customers" />
            <button type="submit">Search</button>
            {query && <Link href="/dashboard/customers" aria-label="Clear customer search">Clear</Link>}
          </form>
        </div>

        {customers.length === 0 ? <div className="customer-empty">
          <span><UsersRound size={22} /></span>
          <h3>{query ? "No customers found" : "No customers yet"}</h3>
          <p>{query ? "Try a different name, phone number or email." : "Customers are added automatically when they make a booking."}</p>
        </div> : <div className="customer-table" role="table" aria-label="Customers">
          <div className="customer-table-head" role="row"><span>Customer</span><span>Contact</span><span>Bookings</span><span>Last visit</span><span /></div>
          {customers.map((customer) => {
            const initials = customer.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
            return <div className="customer-table-row" role="row" key={customer.id}>
              <div className="customer-person"><span className="customer-avatar-admin">{initials}</span><div><Link href={`/dashboard/customers/${customer.id}`}>{customer.name}</Link><small>{customer.notes ? "Has notes" : "No notes"}</small></div></div>
              <div className="customer-contact"><span>{customer.phone}</span>{customer.email && <small>{customer.email}</small>}</div>
              <span className="customer-booking-count">{customer._count.bookings}</span>
              <span className="customer-last-visit">{customer.bookings[0] ? fmtDate(customer.bookings[0].startsAt, tenantTime) : "Never"}</span>
              <Link className="customer-open-link" href={`/dashboard/customers/${customer.id}`} aria-label={`Open ${customer.name}`}>Open</Link>
            </div>;
          })}
        </div>}

        <footer className="customer-pagination">
          <p>Page {page} of {pageCount} · {total} {total === 1 ? "customer" : "customers"}</p>
          <nav aria-label="Customer pages">
            {page > 1 ? <Link href={pageUrl(page - 1)}>Previous</Link> : <span>Previous</span>}
            {page < pageCount ? <Link href={pageUrl(page + 1)}>Next</Link> : <span>Next</span>}
          </nav>
        </footer>
      </section>

      <aside className="customer-add-panel" id="add-customer">
        <div className="customer-panel-header"><div><p className="admin-page-eyebrow">Quick entry</p><h2>Add a customer</h2></div></div>
        <CustomerForm />
      </aside>
    </div>
  </div>;
}
