function normalizedWhatsAppDigits(value: string) {
  let digits = value.trim().replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^0[17]\d{8}$/.test(digits)) digits = `254${digits.slice(1)}`;
  return /^\d{8,15}$/.test(digits) ? digits : null;
}

export function normalizeWhatsAppNumber(value: string) {
  const digits = normalizedWhatsAppDigits(value);
  if (!digits) throw new Error("Enter a WhatsApp number in international format, for example +254712345678.");
  return digits;
}

export function createWhatsAppLink(phone: string, message: string) {
  const digits = normalizedWhatsAppDigits(phone);
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}
