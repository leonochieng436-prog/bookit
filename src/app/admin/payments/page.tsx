import Link from "next/link";
import { z } from "zod";
import { Check, CreditCard, X } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { SUBSCRIPTION_PLANS } from "@/lib/subscription-plans";
import { reviewSubscriptionPayment } from "./actions";

export const metadata = { title: "Payments", robots: { index: false, follow: false } };

const FilterSchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["UNDER_REVIEW", "APPROVED", "REJECTED", ""]).optional(),
  page: z.coerce.number().int().min(1).max(100000).optional(),
}).strict();

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const actor = await requirePlatformAdmin();
  const parsed = FilterSchema.safeParse(await searchParams);
  if (!parsed.success) throw new Error("Invalid subscription filters.");

  const q = parsed.data.q ?? "";
  const status = parsed.data.status || undefined;
  const page = parsed.data.page ?? 1;
  const isSuperAdmin = actor.platformRole === "SUPER_ADMIN";
  const searchPlaceholder = isSuperAdmin
    ? "Search business or payment reference"
    : "Search business";
  const where = {
    ...(status ? { status } : {}),
    ...(q ? {
      OR: [
        { tenant: { is: { name: { contains: q, mode: "insensitive" as const } } } },
        ...(isSuperAdmin
          ? [{ paymentReference: { contains: q, mode: "insensitive" as const } }]
          : []),
      ],
    } : {}),
  };
  const [invoices, total, reviewCounts] = await Promise.all([
    db.subscriptionInvoice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * 20,
      take: 20,
      include: { tenant: { select: { name: true, slug: true, timezone: true } } },
    }),
    db.subscriptionInvoice.count({ where }),
    db.subscriptionInvoice.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / 20));
  const countByStatus = (value: "UNDER_REVIEW" | "APPROVED" | "REJECTED") =>
    reviewCounts.find((group) => group.status === value)?._count._all ?? 0;
  const paymentStats = [
    { label: "Awaiting review", value: countByStatus("UNDER_REVIEW"), note: "Needs provider verification", icon: CreditCard, tone: "gold" },
    { label: "Approved", value: countByStatus("APPROVED"), note: "Plan access activated", icon: Check, tone: "green" },
    { label: "Rejected", value: countByStatus("REJECTED"), note: "Reference declined", icon: X, tone: "rose" },
  ] as const;

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">MANUAL PAYMENT REVIEW</span>
          <h1>Subscription payments</h1>
          <p>Review tenant payment references and activate verified plans.</p>
        </div>
      </div>

      <div className="admin-audit-notice" role="note">
        Bookit does not process payments. Confirm each reference with your payment provider before approving it.
        {!isSuperAdmin && " Your access is read-only; only a SUPER_ADMIN can approve or reject requests."}
      </div>

      <section className="admin-stat-grid admin-payment-stat-grid" aria-label="Subscription payment request totals">
        {paymentStats.map(({ label, value, note, icon: Icon, tone }) => (
          <article key={label} className="admin-stat-card">
            <div className={`admin-stat-icon admin-tone-${tone}`}><Icon size={18} /></div>
            <p>{label}</p>
            <strong>{value.toLocaleString()}</strong>
            <small>{note}</small>
          </article>
        ))}
      </section>

      <form className="admin-filter-bar">
        <label className="sr-only" htmlFor="subscription-q">{searchPlaceholder}</label>
        <input id="subscription-q" name="q" defaultValue={q} placeholder={searchPlaceholder} />
        <label className="sr-only" htmlFor="subscription-status">Filter by review status</label>
        <select id="subscription-status" name="status" defaultValue={status ?? ""}>
          <option value="">All requests</option>
          <option value="UNDER_REVIEW">Awaiting review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <button className="admin-primary-button">Search payments</button>
      </form>

      <div className="admin-table-frame">
        <div className="overflow-x-auto">
          <table className="admin-table min-w-[1180px] text-left text-sm">
            <thead>
              <tr>
                <th>Business</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Payment reference</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length ? invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td>
                    <Link className="admin-table-primary" href={`/admin/businesses/${invoice.tenantId}`}>
                      {invoice.tenant.name}
                    </Link>
                    <span className="admin-mono block">{invoice.tenant.slug}</span>
                  </td>
                  <td>{SUBSCRIPTION_PLANS[invoice.plan].name} · {invoice.interval.toLowerCase()}</td>
                  <td>KES {invoice.amountKes.toLocaleString("en-KE")}</td>
                  <td>
                    <span className="admin-mono">
                      {isSuperAdmin ? invoice.paymentReference : maskReference(invoice.paymentReference)}
                    </span>
                  </td>
                  <td>{invoice.submittedAt.toLocaleDateString("en-KE", { timeZone: invoice.tenant.timezone })}</td>
                  <td><span className={`admin-status-pill ${statusClass(invoice.status)}`}>{invoice.status.replace("_", " ").toLowerCase()}</span></td>
                  <td>
                    {isSuperAdmin && invoice.status === "UNDER_REVIEW" ? (
                      <form action={reviewSubscriptionPayment} className="admin-subscription-review-form">
                        <input type="hidden" name="invoiceId" value={invoice.id} />
                        <label>
                          Decision
                          <select name="decision" defaultValue="APPROVE">
                            <option value="APPROVE">Verify and activate</option>
                            <option value="REJECT">Reject reference</option>
                          </select>
                        </label>
                        <label>
                          Review note (required when rejecting)
                          <textarea name="reviewNote" maxLength={500} rows={2} />
                        </label>
                        <button className="admin-primary-button">Save review</button>
                      </form>
                    ) : invoice.reviewNote ? invoice.reviewNote : isSuperAdmin ? "No action needed" : "Read-only access"}
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={7} className="admin-empty-cell">No payment requests match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination page={page} pages={pages} q={q} status={status ?? ""} />
    </div>
  );
}

function statusClass(status: "UNDER_REVIEW" | "APPROVED" | "REJECTED") {
  if (status === "APPROVED") return "admin-pill-active";
  if (status === "REJECTED") return "admin-pill-suspended";
  return "admin-pill-neutral";
}

function maskReference(reference: string) {
  return reference.length < 7 ? "Hidden from SUPPORT" : `${reference.slice(0, 2)}...${reference.slice(-3)}`;
}

function Pagination({ page, pages, q, status }: { page: number; pages: number; q: string; status: string }) {
  const href = (next: number) => `/admin/payments?${new URLSearchParams({ q, status, page: String(next) })}`;
  return (
    <div className="admin-pagination">
      <span>Page <strong>{page}</strong> of {pages}</span>
      <div>
        {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
        {page < pages && <Link href={href(page + 1)}>Next</Link>}
      </div>
    </div>
  );
}
