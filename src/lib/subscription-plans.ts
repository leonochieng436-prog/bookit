import { zonedTime } from "./time";

export const MPESA_TILL_NUMBER = "4798101";

export const SUBSCRIPTION_PLANS = {
  STARTER: {
    name: "Starter",
    audience: "For individuals and freelancers",
    monthlyPrice: 449,
    yearlyPrice: 4490,
    monthlyBookingLimit: 50,
    memberLimit: 1,
    features: [
      "1 business profile",
      "1 team member (owner)",
      "Unlimited services",
      "Up to 50 bookings per month",
      "Personalized booking page",
      "Custom operating hours",
      "Customer management",
      "Booking confirmation and status management",
      "Mobile-friendly dashboard",
      "Basic booking history",
    ],
  },
  PROFESSIONAL: {
    name: "Professional",
    audience: "For established individuals and small businesses",
    monthlyPrice: 699,
    yearlyPrice: 6990,
    monthlyBookingLimit: 250,
    memberLimit: 3,
    features: [
      "Everything in Starter",
      "Unlimited services",
      "Up to 250 bookings per month",
      "Up to 3 team members",
      "Advanced booking management",
      "Customer notes and records",
      "Blocked dates and unavailable hours",
      "Booking and payment status tracking",
      "Business profile customization",
      "Booking performance overview",
      "Priority email support",
    ],
  },
  BUSINESS: {
    name: "Business",
    audience: "For growing businesses and teams",
    monthlyPrice: 1499,
    yearlyPrice: 14990,
    monthlyBookingLimit: 1000,
    memberLimit: 10,
    features: [
      "Everything in Professional",
      "Unlimited services",
      "Up to 1,000 bookings per month",
      "Up to 10 team members",
      "Advanced business scheduling",
      "Detailed booking reports",
      "Customer booking history",
      "Advanced business settings",
      "Enhanced business branding",
      "Priority customer support",
    ],
  },
} as const;

export const SUBSCRIPTION_PLAN_CODES = ["STARTER", "PROFESSIONAL", "BUSINESS"] as const;
export type PlanCode = (typeof SUBSCRIPTION_PLAN_CODES)[number];
export type BillingInterval = "MONTHLY" | "YEARLY";
export type EffectiveSubscriptionStatus = "TRIAL" | "ACTIVE" | "LEGACY" | "EXPIRED";

export const TRIAL_DAYS = 14;

export function getPlanPrice(plan: PlanCode, interval: BillingInterval) {
  return interval === "MONTHLY"
    ? SUBSCRIPTION_PLANS[plan].monthlyPrice
    : SUBSCRIPTION_PLANS[plan].yearlyPrice;
}

export function hasReachedPlanLimit(used: number, limit: number) {
  return used >= limit;
}

export function getEffectiveSubscriptionStatus(
  subscription: {
    status: "TRIAL" | "ACTIVE" | "LEGACY";
    trialEndsAt: Date | null;
    currentPeriodEnd: Date | null;
  },
  now = new Date(),
): EffectiveSubscriptionStatus {
  if (subscription.status === "LEGACY") return "LEGACY";
  if (subscription.status === "TRIAL") {
    return subscription.trialEndsAt && subscription.trialEndsAt > now ? "TRIAL" : "EXPIRED";
  }
  return subscription.currentPeriodEnd && subscription.currentPeriodEnd > now ? "ACTIVE" : "EXPIRED";
}

export function getTenantCalendarMonthRange(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const value = (type: "year" | "month") => {
    const part = parts.find((item) => item.type === type);
    if (!part) throw new Error(`Could not determine the tenant-local ${type}.`);
    return part.value;
  };
  const year = Number(value("year"));
  const month = Number(value("month"));
  const firstDay = `${year}-${String(month).padStart(2, "0")}-01`;
  const nextMonth = new Date(Date.UTC(year, month, 1));
  const nextMonthFirstDay = `${nextMonth.getUTCFullYear()}-${String(nextMonth.getUTCMonth() + 1).padStart(2, "0")}-01`;

  return {
    start: zonedTime(firstDay, 0, timezone),
    end: zonedTime(nextMonthFirstDay, 0, timezone),
  };
}

export function addBillingInterval(start: Date, interval: BillingInterval) {
  const monthOffset = interval === "MONTHLY" ? 1 : 12;
  const totalMonth = start.getUTCFullYear() * 12 + start.getUTCMonth() + monthOffset;
  const year = Math.floor(totalMonth / 12);
  const month = totalMonth % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(
    year,
    month,
    Math.min(start.getUTCDate(), lastDay),
    start.getUTCHours(),
    start.getUTCMinutes(),
    start.getUTCSeconds(),
    start.getUTCMilliseconds(),
  ));
}

export function getNextBillingPeriodStart(
  now: Date,
  dates: Array<Date | null | undefined>,
) {
  const latest = dates.reduce((timestamp, date) => Math.max(timestamp, date?.getTime() ?? 0), now.getTime());
  return new Date(latest);
}
