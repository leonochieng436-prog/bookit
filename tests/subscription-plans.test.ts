import { describe, expect, it } from "vitest";
import {
  addBillingInterval,
  getEffectiveSubscriptionStatus,
  getTenantCalendarMonthRange,
  hasReachedPlanLimit,
} from "../src/lib/subscription-plans";

describe("subscription plan helpers", () => {
  it("uses the tenant-local calendar month even when UTC is still in the prior month", () => {
    const range = getTenantCalendarMonthRange(
      new Date("2026-02-28T22:30:00.000Z"),
      "Africa/Nairobi",
    );

    expect(range.start.toISOString()).toBe("2026-02-28T21:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-03-31T21:00:00.000Z");
  });

  it("treats reaching the booking count as reaching the limit", () => {
    expect(hasReachedPlanLimit(49, 50)).toBe(false);
    expect(hasReachedPlanLimit(50, 50)).toBe(true);
  });

  it("keeps legacy access while marking ended trials as expired", () => {
    const now = new Date("2026-06-01T00:00:00.000Z");
    expect(getEffectiveSubscriptionStatus({
      status: "LEGACY",
      trialEndsAt: null,
      currentPeriodEnd: null,
    }, now)).toBe("LEGACY");
    expect(getEffectiveSubscriptionStatus({
      status: "TRIAL",
      trialEndsAt: new Date("2026-05-31T23:59:59.000Z"),
      currentPeriodEnd: null,
    }, now)).toBe("EXPIRED");
  });

  it("preserves month-end dates when extending annual periods", () => {
    expect(addBillingInterval(new Date("2024-02-29T10:00:00.000Z"), "YEARLY").toISOString())
      .toBe("2025-02-28T10:00:00.000Z");
  });
});
