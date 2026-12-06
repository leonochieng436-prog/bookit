import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSlots } from "../src/lib/slots";

vi.mock("../src/lib/db", () => ({ db: {} }));

const date = "2099-01-05";
const tenant = { id: "tenant-1", timezone: "UTC", slotMinutes: 30, minNoticeMinutes: 0 };
const service = { durationMin: 30, bufferMin: 0 };

describe("getSlots", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("scopes availability reads to the tenant and excludes a booking being rescheduled", async () => {
    const client = {
      businessHours: { findMany: vi.fn().mockResolvedValue([{ startMinute: 600, endMinute: 780 }]) },
      booking: { findMany: vi.fn().mockResolvedValue([{
        startsAt: new Date(`${date}T10:30:00Z`),
        endsAt: new Date(`${date}T11:00:00Z`),
        service: { bufferMin: 15 },
      }]) },
      blockedTime: { findMany: vi.fn().mockResolvedValue([{
        startsAt: new Date(`${date}T11:30:00Z`),
        endsAt: new Date(`${date}T12:00:00Z`),
      }]) },
    } as unknown as NonNullable<Parameters<typeof getSlots>[3]>;

    const slots = await getSlots(tenant, service, date, client, "booking-being-rescheduled");

    expect(slots.map((slot) => slot.toISOString())).toEqual([
      `${date}T10:00:00.000Z`,
      `${date}T12:00:00.000Z`,
      `${date}T12:30:00.000Z`,
    ]);
    expect(client.businessHours.findMany).toHaveBeenCalledWith({
      where: { tenantId: tenant.id, dayOfWeek: 1 },
    });
    expect(client.booking.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: tenant.id,
        id: { not: "booking-being-rescheduled" },
      }),
    }));
    expect(client.blockedTime.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: tenant.id }),
    }));
  });

  it("does not query bookings or blocks when the business is closed", async () => {
    const client = {
      businessHours: { findMany: vi.fn().mockResolvedValue([]) },
      booking: { findMany: vi.fn() },
      blockedTime: { findMany: vi.fn() },
    } as unknown as NonNullable<Parameters<typeof getSlots>[3]>;

    await expect(getSlots(tenant, service, date, client)).resolves.toEqual([]);
    expect(client.booking.findMany).not.toHaveBeenCalled();
    expect(client.blockedTime.findMany).not.toHaveBeenCalled();
  });
});
