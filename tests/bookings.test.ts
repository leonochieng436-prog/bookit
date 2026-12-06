import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireTenant: vi.fn(),
  findFirst: vi.fn(),
  updateMany: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requireTenant: mocks.requireTenant }));
vi.mock("@/lib/db", () => ({
  db: { booking: { findFirst: mocks.findFirst, updateMany: mocks.updateMany } },
}));
vi.mock("@/lib/slots", () => ({ getSlots: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { setBookingStatus } from "../src/app/dashboard/bookings/actions";

describe("setBookingStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireTenant.mockResolvedValue({ tid: "tenant-from-session" });
    mocks.findFirst.mockResolvedValue({ status: "CONFIRMED" });
    mocks.updateMany.mockResolvedValue({ count: 0 });
  });

  it("scopes booking updates to the authenticated tenant", async () => {
    const form = new FormData();
    form.set("id", "booking-from-another-tenant");
    form.set("status", "CONFIRMED");

    await expect(setBookingStatus(form)).rejects.toThrow("Booking not found in this business.");

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "booking-from-another-tenant", tenantId: "tenant-from-session" },
      data: { status: "CONFIRMED" },
    });
  });
});
