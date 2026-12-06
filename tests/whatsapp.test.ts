import { describe, expect, it } from "vitest";
import { createWhatsAppLink } from "../src/lib/whatsapp";

describe("createWhatsAppLink", () => {
  it("normalizes the recipient and URL-encodes the appointment message", () => {
    const link = createWhatsAppLink("0712 345 678", "Your booking & appointment");

    expect(link).toBe("https://wa.me/254712345678?text=Your%20booking%20%26%20appointment");
  });

  it("does not create a chat link for an invalid phone number", () => {
    expect(createWhatsAppLink("12345", "Appointment details")).toBeNull();
  });
});
