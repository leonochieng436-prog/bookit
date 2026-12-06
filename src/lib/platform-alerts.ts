import { sendPlatformAdminEmail } from "@/lib/notifications";

type AlertDetail = { label: string; value: string };

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function makeAlert(
  subject: string,
  title: string,
  intro: string,
  details: AlertDetail[],
  path: string,
  linkText: string,
) {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const url = `${baseUrl}${path}`;
  const text = `${title}\n\n${intro}\n\n${details.map(({ label, value }) => `${label}: ${value}`).join("\n")}\n\n${linkText}: ${url}`;
  const htmlDetails = details
    .map(({ label, value }) => `<p style="margin:8px 0"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`)
    .join("");
  const html = `<main style="font:16px Arial,sans-serif;color:#171914"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(intro)}</p><section style="border:1px solid #e6e5dc;padding:16px">${htmlDetails}</section><p><a href="${escapeHtml(url)}" style="display:inline-block;background:#facc15;color:#171914;padding:12px 16px;text-decoration:none">${escapeHtml(linkText)}</a></p><small>Bookit platform alert</small></main>`;
  return { subject, text, html };
}

export async function notifyAdminsOfNewRegistration(input: {
  tenantId: string;
  businessName: string;
  slug: string;
  ownerName: string;
  ownerEmail: string;
}) {
  await sendPlatformAdminEmail(makeAlert(
    "[Bookit] New business registration",
    "New business registration",
    "A new user registered and created a business account.",
    [
      { label: "Business", value: input.businessName },
      { label: "Booking page", value: `/${input.slug}` },
      { label: "Owner", value: input.ownerName },
      { label: "Owner email", value: input.ownerEmail },
    ],
    `/admin/businesses/${encodeURIComponent(input.tenantId)}`,
    "View business",
  ));
}

export async function notifyAdminsOfSubscriptionRequest(input: {
  tenantId: string;
  businessName: string;
  plan: string;
  interval: string;
  amountKes: number;
  paymentReference: string;
}) {
  await sendPlatformAdminEmail(makeAlert(
    "[Bookit] Subscription payment needs review",
    "Subscription payment needs review",
    "A business owner submitted a payment reference. Verify it before activating the plan.",
    [
      { label: "Business", value: input.businessName },
      { label: "Plan", value: `${input.plan} · ${input.interval}` },
      { label: "Amount", value: `KES ${input.amountKes.toLocaleString("en-KE")}` },
      { label: "Payment reference", value: input.paymentReference },
    ],
    "/admin/payments",
    "Review payment",
  ));
}

export async function notifyAdminsOfAdminLockout(input: {
  email: string;
  role: string;
  ip: string | null;
  lockedUntil: Date;
}) {
  await sendPlatformAdminEmail(makeAlert(
    "[Bookit] Platform admin account locked",
    "Platform admin account locked",
    "An admin account reached the failed-login limit and was locked for 15 minutes.",
    [
      { label: "Account", value: input.email },
      { label: "Role", value: input.role },
      { label: "IP address", value: input.ip || "Unavailable" },
      { label: "Locked until", value: input.lockedUntil.toISOString() },
    ],
    "/admin/audit",
    "Review audit log",
  ));
}
