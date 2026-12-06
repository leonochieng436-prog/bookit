import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import Link from "next/link";
import { getEffectiveSubscriptionStatus } from "@/lib/subscription-plans";
import TenantSidebar from "./TenantSidebar";
export const metadata = { robots: { index: false, follow: false } };
export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const { uid, tid, tenant, role } = await requireTenant();
  const [memberships, pendingBookings, user, subscription] = await Promise.all([
    db.tenantMember.findMany({
      where: { userId: uid },
      include: { tenant: { select: { id: true, name: true } } },
      orderBy: { tenant: { name: "asc" } },
    }),
    db.booking.count({ where: { tenantId: tid, status: "PENDING" } }),
    db.user.findUnique({ where: { id: uid }, select: { name: true, email: true } }),
    db.tenantSubscription.findUnique({
      where: { tenantId: tid },
      select: { status: true, trialEndsAt: true, currentPeriodEnd: true },
    }),
  ]);
  const subscriptionStatus = subscription ? getEffectiveSubscriptionStatus(subscription) : null;
  const periodEnd = subscription?.status === "TRIAL" ? subscription.trialEndsAt : subscription?.currentPeriodEnd;
  const daysRemaining = periodEnd ? Math.ceil((periodEnd.getTime() - Date.now()) / 86_400_000) : null;
  const showSubscriptionNotice = subscriptionStatus === "EXPIRED"
    || ((subscriptionStatus === "TRIAL" || subscriptionStatus === "ACTIVE") && daysRemaining !== null && daysRemaining <= 3);
  return <div className="container-main dashboard-shell mx-auto flex flex-col py-0 md:flex-row">
    <TenantSidebar
      tenantId={tid}
      tenantSlug={tenant.slug}
      tenantName={tenant.name}
      tenantCategory={tenant.category}
      role={role}
      userName={user?.name ?? "Bookit user"}
      userEmail={user?.email ?? ""}
      memberships={memberships.map((membership) => ({ id: membership.tenant.id, name: membership.tenant.name }))}
      pendingBookings={pendingBookings}
    />
    <div className="dashboard-content min-w-0 flex-1">
      {showSubscriptionNotice && subscriptionStatus && (
        <aside className="subscription-dashboard-notice" role="status">
          <p>
            {subscriptionStatus === "EXPIRED"
              ? "Your trial or billing period has ended. Your dashboard and bookings remain available; your current plan limits still apply."
              : `Your ${subscriptionStatus === "TRIAL" ? "trial" : "subscription period"} ends in ${Math.max(0, daysRemaining ?? 0)} ${daysRemaining === 1 ? "day" : "days"}.`}
          </p>
          <Link href="/dashboard/subscription">Review subscription</Link>
        </aside>
      )}
      {children}
    </div>
  </div>;
}
