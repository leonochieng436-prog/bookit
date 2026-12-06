import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "../src/lib/db";
import { sendPlatformAdminEmail } from "../src/lib/notifications";

vi.mock("../src/lib/db", () => ({
  db: { user: { findMany: vi.fn() } },
}));

describe("platform admin email alerts", () => {
  const fetchMock = vi.fn();

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("sends an alert to each SUPER_ADMIN through the configured provider", async () => {
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    vi.stubEnv("RESEND_API_KEY", "test-api-key");
    vi.stubEnv("NOTIFICATION_FROM_EMAIL", "alerts@example.test");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ id: "email-id" }),
    });
    vi.mocked(db.user.findMany).mockResolvedValue([
      { email: "one@example.test" },
      { email: "two@example.test" },
    ] as never);

    await sendPlatformAdminEmail({
      subject: "[Bookit] New business registration",
      text: "A new business registered.",
      html: "<p>New business</p>",
    });

    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { platformRole: "SUPER_ADMIN" },
      select: { email: true },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const recipients = fetchMock.mock.calls.map(([, request]) =>
      JSON.parse(request.body).to as string[],
    );
    expect(recipients).toEqual([["one@example.test"], ["two@example.test"]]);
  });

  it("fails explicitly when no SUPER_ADMIN recipient exists", async () => {
    vi.mocked(db.user.findMany).mockResolvedValue([]);

    await expect(sendPlatformAdminEmail({
      subject: "[Bookit] Alert",
      text: "Alert",
      html: "<p>Alert</p>",
    })).rejects.toThrow("No SUPER_ADMIN email recipients are configured.");
  });
});
