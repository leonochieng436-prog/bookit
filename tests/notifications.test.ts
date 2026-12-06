import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { getEmailProviderStatus, normalizeWhatsAppNumber } from "../src/lib/notifications";

afterEach(() => vi.unstubAllEnvs());

describe("normalizeWhatsAppNumber", () => {
  it.each([
    ["+254 712 345 678", "254712345678"],
    ["0712-345-678", "254712345678"],
    ["001 202 555 0123", "12025550123"],
  ])("normalizes %s to the international digits", (input, expected) => {
    expect(normalizeWhatsAppNumber(input)).toBe(expected);
  });

  describe("getEmailProviderStatus", () => {
    it("allows Gmail SMTP without Resend credentials or a custom sender domain", () => {
      vi.stubEnv("EMAIL_PROVIDER", "gmail");
      vi.stubEnv("GMAIL_USER", "owner@gmail.com");
      vi.stubEnv("GMAIL_APP_PASSWORD", "app-password");
      vi.stubEnv("RESEND_API_KEY", "");
      vi.stubEnv("NOTIFICATION_FROM_EMAIL", "");

      expect(getEmailProviderStatus()).toMatchObject({ provider: "gmail", configured: true });
    });

    it("requires a Gmail App Password", () => {
      vi.stubEnv("EMAIL_PROVIDER", "gmail");
      vi.stubEnv("GMAIL_USER", "owner@gmail.com");
      vi.stubEnv("GMAIL_APP_PASSWORD", "");

      expect(getEmailProviderStatus()).toMatchObject({ provider: "gmail", configured: false });
    });
  });

  it("rejects values that are not valid international phone lengths", () => {
    expect(() => normalizeWhatsAppNumber("12345")).toThrow("international format");
  });
});
