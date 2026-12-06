import type { Prisma } from "@prisma/client";
import {
  hasReachedPlanLimit,
  getTenantCalendarMonthRange,
  SUBSCRIPTION_PLANS,
} from "./subscription-plans";

export class SubscriptionLimitError extends Error {
  constructor(readonly limitType: "BOOKING" | "TEAM_MEMBER") {
    super(limitType === "BOOKING" ? "BOOKING_LIMIT_REACHED" : "TEAM_MEMBER_LIMIT_REACHED");
    this.name = "SubscriptionLimitError";
  }
}

export async function getBookingCapacity(
  client: Prisma.TransactionClient,
  tenantId: string,
  timezone: string,
  now = new Date(),
) {
  const subscription = await client.tenantSubscription.findUnique({
    where: { tenantId },
    select: { plan: true, status: true },
  });
  if (!subscription || subscription.status === "LEGACY" || !subscription.plan) return null;

  const range = getTenantCalendarMonthRange(now, timezone);
  const used = await client.booking.count({
    where: { tenantId, createdAt: { gte: range.start, lt: range.end } },
  });
  const limit = SUBSCRIPTION_PLANS[subscription.plan].monthlyBookingLimit;
  return { used, limit };
}

export async function assertBookingCapacity(
  client: Prisma.TransactionClient,
  tenantId: string,
  timezone: string,
  now = new Date(),
) {
  const capacity = await getBookingCapacity(client, tenantId, timezone, now);
  if (capacity && hasReachedPlanLimit(capacity.used, capacity.limit)) {
    throw new SubscriptionLimitError("BOOKING");
  }
}

export async function getMemberCapacity(
  client: Prisma.TransactionClient,
  tenantId: string,
) {
  const subscription = await client.tenantSubscription.findUnique({
    where: { tenantId },
    select: { plan: true, status: true },
  });
  if (!subscription || subscription.status === "LEGACY" || !subscription.plan) return null;

  const used = await client.tenantMember.count({ where: { tenantId } });
  const limit = SUBSCRIPTION_PLANS[subscription.plan].memberLimit;
  return { used, limit };
}

export async function assertMemberCapacity(
  client: Prisma.TransactionClient,
  tenantId: string,
) {
  const capacity = await getMemberCapacity(client, tenantId);
  if (capacity && hasReachedPlanLimit(capacity.used, capacity.limit)) {
    throw new SubscriptionLimitError("TEAM_MEMBER");
  }
}
