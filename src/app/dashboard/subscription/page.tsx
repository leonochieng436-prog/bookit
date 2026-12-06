import { getPlatformSettings } from "@/lib/platform-settings";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { getBookingCapacity, getMemberCapacity } from "@/lib/subscription-entitlements";
import {
  getEffectiveSubscriptionStatus,
  getTenantCalendarMonthRange,
  SUBSCRIPTION_PLAN_CODES,
  SUBSCRIPTION_PLANS,
} from "@/lib/subscription-plans";
import SubscriptionRequestForm from "./SubscriptionRequestForm";
import MpesaPaymentDialog from "./MpesaPaymentDialog";

export const metadata = { title: "Subscription", robots: { index: false, follow: false } };

export default async function SubscriptionPage() {
  const { tid, tenant } = await requireOwner();
  const [subscription, settings, bookingCapacity, memberCapacity] = await Promise.all([
    db.tenantSubscription.findUnique({
      where: { tenantId: tid },
      include: { invoices: { orderBy: { createdAt: "desc" }, take: 10 } },
    }),
    getPlatformSettings(),
    getBookingCapacity(db, tid, tenant.timezone),
    getMemberCapacity(db, tid),
  ]);
  if (!subscription) throw new Error("No subscription record exists for this business.");

  const status = getEffectiveSubscriptionStatus(subscription);
  const pendingReview = subscription.invoices.some((invoice) => invoice.status === "UNDER_REVIEW");
  const periodEnd = subscription.status === "TRIAL"
    ? subscription.trialEndsAt
    : subscription.currentPeriodEnd;
  const monthRange = getTenantCalendarMonthRange(new Date(), tenant.timezone);
  const bookingCount = bookingCapacity?.used ?? await db.booking.count({
    where: { tenantId: tid, createdAt: { gte: monthRange.start, lt: monthRange.end } },
  });
  const memberCount = memberCapacity?.used ?? await db.tenantMember.count({ where: { tenantId: tid } });

  return (
    <div className="tenant-management-page subscription-page">
      <header className="tenant-management-header">
        <div>
          <p className="tenant-management-eyebrow">Billing</p>
          <h1>Subscription</h1>
          <p>Review your plan, usage and payment requests for {tenant.name}.</p>
        </div>
      </header>

      <section className="subscription-current-panel">
        <div>
          <p className="list-label">Current access</p>
          <h2>{status === "LEGACY" ? "Existing account" : subscription.plan ? SUBSCRIPTION_PLANS[subscription.plan].name : "No plan selected"}</h2>
          <span className={`subscription-status subscription-status-${status.toLowerCase()}`}>{statusLabel(status, subscription.status)}</span>
        </div>
        <div className="subscription-current-dates">
          {periodEnd
            ? <p>{status === "TRIAL" ? "Trial ends" : "Current period ends"} <strong>{formatDate(periodEnd, tenant.timezone)}</strong></p>
            : <p>Existing access continues while Bookit plans the subscription migration.</p>}
          {subscription.interval && <p>Billing period: <strong>{subscription.interval.toLowerCase()}</strong></p>}
        </div>
      </section>

      <section className="subscription-usage-panel" aria-label="Plan usage this month">
        <div>
          <span>Bookings created this month</span>
          <strong>{bookingCapacity ? `${bookingCount} / ${bookingCapacity.limit}` : `${bookingCount} / No limit`}</strong>
          <small>Cancelled bookings count toward the monthly limit.</small>
        </div>
        <div>
          <span>Team members</span>
          <strong>{memberCapacity ? `${memberCount} / ${memberCapacity.limit}` : `${memberCount} / No limit`}</strong>
          <small>The business owner counts as one team member.</small>
        </div>
      </section>

      {status === "EXPIRED" && (
        <p className="subscription-expired-note" role="status">
          This trial or billing period has ended. Bookit will keep your dashboard and bookings available; your current plan limits still apply.
        </p>
      )}
      {status === "LEGACY" && (
        <p className="subscription-legacy-note" role="status">
          Your existing account remains active and is not being charged. Choose a plan when you are ready to move to subscriptions.
        </p>
      )}

      <section className="subscription-plans-section">
        <div className="subscription-section-heading">
          <div><p className="list-label">Bookit plans</p><h2>Choose a plan</h2></div>
          <p>Payments are handled outside Bookit and checked by a SUPER_ADMIN.</p>
        </div>
        <div className="subscription-plans-grid">
          {SUBSCRIPTION_PLAN_CODES.map((planCode) => {
            const plan = SUBSCRIPTION_PLANS[planCode];
            return (
              <article className={`subscription-plan-card${planCode === subscription.plan ? " is-current" : ""}`} key={planCode}>
                <h3>{plan.name}</h3>
                <p>KES {plan.monthlyPrice.toLocaleString("en-KE")} monthly</p>
                <p>KES {plan.yearlyPrice.toLocaleString("en-KE")} yearly</p>
                <ul>
                  <li>{plan.monthlyBookingLimit.toLocaleString("en-KE")} bookings created per calendar month</li>
                  <li>{plan.memberLimit} team {plan.memberLimit === 1 ? "member" : "members"}, including the owner</li>
                  {plan.features.filter((feature) => !feature.startsWith("Up to ") && !feature.startsWith("1 team member") && !feature.startsWith("1 staff account")).slice(0, 5).map((feature) => <li key={feature}>{feature}</li>)}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section className="subscription-payment-panel">
        <div>
          <p className="list-label">Manual payment</p>
          <h2>Submit a payment reference</h2>
          <p className="subscription-payment-instructions">{settings.manualPaymentInstructions}</p>
          <MpesaPaymentDialog />
          {settings.supportEmail && <p>Questions? <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a></p>}
        </div>
        <SubscriptionRequestForm
          currentPlan={subscription.plan}
          currentInterval={subscription.interval}
          pendingReview={pendingReview}
        />
      </section>

      <section className="subscription-history">
        <div className="subscription-section-heading">
          <div><p className="list-label">Payment history</p><h2>Recent requests</h2></div>
        </div>
        <div className="overflow-x-auto">
          <table>
            <thead><tr><th>Plan</th><th>Amount</th><th>Reference</th><th>Submitted</th><th>Billing period</th><th>Status</th><th>Review note</th></tr></thead>
            <tbody>
              {subscription.invoices.length ? subscription.invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td>{SUBSCRIPTION_PLANS[invoice.plan].name} · {invoice.interval.toLowerCase()}</td>
                  <td>KES {invoice.amountKes.toLocaleString("en-KE")}</td>
                  <td>{invoice.paymentReference}</td>
                  <td>{formatDate(invoice.submittedAt, tenant.timezone)}</td>
                  <td>{formatDate(invoice.periodStart, tenant.timezone)} – {formatDate(invoice.periodEnd, tenant.timezone)}</td>
                  <td>{invoice.status.replace("_", " ").toLowerCase()}</td>
                  <td>{invoice.reviewNote ?? "—"}</td>
                </tr>
              )) : <tr><td colSpan={7}>No payment requests yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function formatDate(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: timezone }).format(date);
}

function statusLabel(status: ReturnType<typeof getEffectiveSubscriptionStatus>, storedStatus: "TRIAL" | "ACTIVE" | "LEGACY") {
  if (status === "EXPIRED") return storedStatus === "TRIAL" ? "Trial ended" : "Period ended";
  if (status === "TRIAL") return "Trial";
  if (status === "LEGACY") return "Legacy access";
  return "Active";
}
