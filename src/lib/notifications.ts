import { Prisma } from "@prisma/client";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export { normalizeWhatsAppNumber } from "@/lib/whatsapp";

type Channel = "EMAIL" | "WHATSAPP";
type NoticeType = "NEW_BOOKING" | "APPOINTMENT_REMINDER" | "DAILY_SUMMARY" | "BOOKING_STATUS";
type TenantContacts = { id: string; name: string; email: string | null; whatsapp: string | null; timezone: string; slug?: string };
type Payload = Record<string, unknown>;
type EmailMessage = { subject: string; text: string; html: string };

const MAX_ATTEMPTS = 5;
const BOOKING_STATUSES = ["PENDING", "CONFIRMED"] as const;

export function getEmailProviderStatus() {
  const provider = process.env.EMAIL_PROVIDER?.trim().toLowerCase() || "resend";
  if (provider === "gmail") {
    return {
      provider,
      label: "Gmail",
      configured: Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
      setupMessage: "Set GMAIL_USER and GMAIL_APP_PASSWORD. Use a Google App Password, not your account password.",
    };
  }
  if (provider === "resend") {
    return {
      provider,
      label: "Resend",
      configured: Boolean(process.env.RESEND_API_KEY && process.env.NOTIFICATION_FROM_EMAIL),
      setupMessage: "Set RESEND_API_KEY and NOTIFICATION_FROM_EMAIL.",
    };
  }
  return {
    provider: "unknown",
    label: "Unknown",
    configured: false,
    setupMessage: "Set EMAIL_PROVIDER to either gmail or resend.",
  };
}

class ProviderError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
  }
}

const escapeHtml = (value: string) => value
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

const stringValue = (payload: Payload, key: string) => typeof payload[key] === "string" ? payload[key] as string : "";
const numberValue = (payload: Payload, key: string) => typeof payload[key] === "number" ? payload[key] as number : 0;
const arrayValue = (payload: Payload, key: string): Payload[] => Array.isArray(payload[key]) ? payload[key] as Payload[] : [];

function localDateTime(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hour: get("hour"),
    minute: get("minute"),
  };
}

function formattedDate(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-KE", { timeZone: timezone, dateStyle: "full" }).format(new Date(`${value}T12:00:00Z`));
}

function formattedTime(value: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-KE", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(value);
}

export async function getOrCreateNotificationPreferences(tenant: TenantContacts) {
  return db.notificationPreference.upsert({
    where: { tenantId: tenant.id },
    create: {
      tenantId: tenant.id,
      email: tenant.email,
      whatsapp: tenant.whatsapp,
      timezone: tenant.timezone,
    },
    update: {},
  });
}

async function createLog(input: {
  tenantId: string;
  bookingId?: string;
  type: NoticeType;
  channel: Channel;
  recipient: string;
  idempotencyKey: string;
  scheduledAt: Date;
  payload: Payload;
}) {
  await db.notificationLog.createMany({
    data: [{
      ...input,
      payload: input.payload as Prisma.InputJsonValue,
      nextAttemptAt: input.scheduledAt,
    }],
    skipDuplicates: true,
  });
  return db.notificationLog.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
}

function bookingPayload(booking: {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  paymentStatus: string;
  notes: string | null;
  tenant: { id: string; name: string; timezone: string; slug: string };
  customer: { name: string; phone: string; email: string | null };
  service: { name: string; durationMin: number };
}): Payload {
  const localStart = localDateTime(booking.startsAt, booking.tenant.timezone);
  return {
    tenantName: booking.tenant.name,
    tenantTimezone: booking.tenant.timezone,
    tenantSlug: booking.tenant.slug,
    bookingId: booking.id,
    customerName: booking.customer.name,
    customerPhone: booking.customer.phone,
    customerEmail: booking.customer.email ?? "",
    serviceName: booking.service.name,
    durationMin: booking.service.durationMin,
    date: formattedDate(localStart.date, booking.tenant.timezone),
    startTime: formattedTime(booking.startsAt, booking.tenant.timezone),
    endTime: formattedTime(booking.endsAt, booking.tenant.timezone),
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    notes: booking.notes ?? "",
  };
}

function recipientsFor(type: NoticeType, preferences: {
  email: string | null;
  whatsapp: string | null;
  emailBooking: boolean;
  whatsappBooking: boolean;
  emailReminder: boolean;
  whatsappReminder: boolean;
  emailDailySummary: boolean;
  whatsappDailySummary: boolean;
  emailStatusUpdates: boolean;
  whatsappStatusUpdates: boolean;
  dailySummaryEnabled: boolean;
}) {
  const enabled = type === "NEW_BOOKING"
    ? { EMAIL: preferences.emailBooking, WHATSAPP: preferences.whatsappBooking }
    : type === "APPOINTMENT_REMINDER"
      ? { EMAIL: preferences.emailReminder, WHATSAPP: preferences.whatsappReminder }
      : type === "DAILY_SUMMARY"
        ? { EMAIL: preferences.dailySummaryEnabled && preferences.emailDailySummary, WHATSAPP: preferences.dailySummaryEnabled && preferences.whatsappDailySummary }
        : { EMAIL: preferences.emailStatusUpdates, WHATSAPP: preferences.whatsappStatusUpdates };
  return (["EMAIL", "WHATSAPP"] as const).flatMap((channel) => {
    const recipient = channel === "EMAIL" ? preferences.email : preferences.whatsapp;
    return enabled[channel] && recipient ? [{ channel, recipient }] : [];
  });
}

async function queueBookingNotification(bookingId: string, type: NoticeType) {
  const booking = await db.booking.findFirst({
    where: { id: bookingId },
    include: {
      tenant: { select: { id: true, name: true, timezone: true, slug: true, email: true, whatsapp: true } },
      customer: { select: { name: true, phone: true, email: true } },
      service: { select: { name: true, durationMin: true } },
    },
  });
  if (!booking) return;
  if (type === "APPOINTMENT_REMINDER" && !BOOKING_STATUSES.includes(booking.status as typeof BOOKING_STATUSES[number])) return;
  if (type === "APPOINTMENT_REMINDER" && +booking.startsAt - +booking.createdAt < 30 * 60000) return;

  const preferences = await getOrCreateNotificationPreferences(booking.tenant);
  const now = new Date();
  const appointmentDate = localDateTime(booking.startsAt, booking.tenant.timezone).date;
  const data = bookingPayload(booking);
  const scheduledAt = type === "APPOINTMENT_REMINDER" ? new Date(+booking.startsAt - 30 * 60000) : now;
  const occurrence = type === "APPOINTMENT_REMINDER"
    ? booking.startsAt.toISOString()
    : type === "BOOKING_STATUS"
      ? `${booking.status}:${booking.updatedAt.toISOString()}`
      : appointmentDate;
  const baseKey = `${booking.tenant.id}:${booking.id}:${type}:${occurrence}`;

  for (const { channel, recipient } of recipientsFor(type, preferences)) {
    const entry = await createLog({
      tenantId: booking.tenant.id,
      bookingId: booking.id,
      type,
      channel,
      recipient,
      idempotencyKey: `${baseKey}:${channel}`,
      scheduledAt,
      payload: data,
    });
    if (entry?.status === "PENDING" && type !== "APPOINTMENT_REMINDER") {
      await deliverNotification(entry.id);
    }
  }
}

export async function notifyNewBooking(bookingId: string) {
  await queueBookingNotification(bookingId, "NEW_BOOKING");
}

export async function notifyBookingStatus(bookingId: string) {
  await queueBookingNotification(bookingId, "BOOKING_STATUS");
}

export async function queueTestNotification(tenant: TenantContacts, channel: Channel, recipient: string) {
  const now = new Date();
  const payload: Payload = {
    tenantName: tenant.name,
    tenantTimezone: tenant.timezone,
    tenantSlug: tenant.slug ?? "",
    bookingId: "BOOKIT-TEST",
    customerName: "Sample customer",
    customerPhone: "+254712345678",
    customerEmail: "",
    serviceName: "Notification test",
    durationMin: 30,
    startsAt: now.toISOString(),
    endsAt: new Date(+now + 30 * 60000).toISOString(),
    date: formattedDate(localDateTime(now, tenant.timezone).date, tenant.timezone),
    startTime: formattedTime(now, tenant.timezone),
    endTime: formattedTime(new Date(+now + 30 * 60000), tenant.timezone),
    status: "CONFIRMED",
    paymentStatus: "NOT_REQUIRED",
    notes: "",
  };
  const idempotencyKey = `${tenant.id}:TEST:${channel}:${now.getTime()}`;
  const entry = await db.notificationLog.create({
    data: {
      tenantId: tenant.id,
      type: "BOOKING_STATUS",
      channel,
      recipient,
      idempotencyKey,
      scheduledAt: now,
      nextAttemptAt: now,
      payload: payload as Prisma.InputJsonValue,
    },
  });
  await deliverNotification(entry.id);
}

export async function cancelPendingBookingReminders(bookingId: string) {
  await db.notificationLog.updateMany({
    where: { bookingId, type: "APPOINTMENT_REMINDER", status: { in: ["PENDING", "PROCESSING"] } },
    data: { status: "CANCELLED", errorMessage: "Booking was cancelled or rescheduled." },
  });
}

function buildEmail(type: NoticeType, payload: Payload) {
  const tenantName = stringValue(payload, "tenantName");
  const timezone = stringValue(payload, "tenantTimezone") || "Africa/Nairobi";
  const bookingId = stringValue(payload, "bookingId");
  const customerName = stringValue(payload, "customerName");
  const serviceName = stringValue(payload, "serviceName");
  const phone = stringValue(payload, "customerPhone");
  const startsAt = new Date(stringValue(payload, "startsAt"));
  const endsAt = new Date(stringValue(payload, "endsAt"));
  const date = formattedDate(localDateTime(startsAt, timezone).date, timezone);
  const start = formattedTime(startsAt, timezone);
  const end = formattedTime(endsAt, timezone);
  const duration = String(numberValue(payload, "durationMin"));
  const status = stringValue(payload, "status").replace(/_/g, " ");
  const notes = stringValue(payload, "notes");
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const url = `${site}/dashboard/bookings/${encodeURIComponent(bookingId)}`;

  if (type === "DAILY_SUMMARY") {
    const appointments = arrayValue(payload, "appointments");
    const day = formattedDate(stringValue(payload, "date"), timezone);
    const dailyUrl = `${site}/dashboard/calendar`;
    const textRows = appointments.map((item, index) => `${index + 1}. ${stringValue(item, "customerName")} — ${stringValue(item, "serviceName")}, ${stringValue(item, "startTime")}–${stringValue(item, "endTime")}, ${stringValue(item, "customerPhone")} (${stringValue(item, "status")})${stringValue(item, "notes") ? `\nNotes: ${stringValue(item, "notes")}` : ""}`);
    const htmlRows = appointments.map((item, index) => `<li><strong>${index + 1}. ${escapeHtml(stringValue(item, "customerName"))}</strong><br>${escapeHtml(stringValue(item, "serviceName"))} · ${escapeHtml(stringValue(item, "startTime"))}–${escapeHtml(stringValue(item, "endTime"))}<br>${escapeHtml(stringValue(item, "customerPhone"))} · ${escapeHtml(stringValue(item, "status"))}${stringValue(item, "notes") ? `<br>Notes: ${escapeHtml(stringValue(item, "notes"))}` : ""}</li>`).join("");
    const subject = `Your Daily Appointment Schedule – ${day}`;
    const total = appointments.length;
    const text = `Good morning ${tenantName},\n\nHere is your appointment schedule for ${day}.\nTotal appointments: ${total}\nConfirmed: ${numberValue(payload, "confirmedCount")}\nPending: ${numberValue(payload, "pendingCount")}\n\n${textRows.join("\n") || "No appointments scheduled today."}\n\nView today's appointments: ${dailyUrl}`;
    const html = `<main style="font:16px Arial,sans-serif;color:#222"><h2>Good morning ${escapeHtml(tenantName)}</h2><p>Here is your appointment schedule for ${escapeHtml(day)}.</p><p>Total: ${total} · Confirmed: ${numberValue(payload, "confirmedCount")} · Pending: ${numberValue(payload, "pendingCount")}</p>${htmlRows ? `<ol>${htmlRows}</ol>` : "<p>No appointments scheduled today.</p>"}<p><a href="${escapeHtml(dailyUrl)}" style="display:inline-block;background:#293d2d;color:white;padding:12px 16px;border-radius:6px;text-decoration:none">View today's appointments</a></p><small>Bookit appointment notifications</small></main>`;
    return { subject, text, html };
  }

  const isReminder = type === "APPOINTMENT_REMINDER";
  const isStatus = type === "BOOKING_STATUS";
  const subject = isReminder
    ? `Appointment Reminder – ${customerName}`
    : isStatus
      ? `Booking Status Update – ${customerName}`
      : `New Booking Received – ${customerName}`;
  const heading = isReminder ? "Upcoming appointment reminder" : isStatus ? "Booking status update" : "New booking received";
  const intro = isReminder ? "An appointment is scheduled to begin in about 30 minutes." : isStatus ? "A booking status has changed." : "You have received a new appointment booking.";
  const details = [
    `Customer: ${customerName}`,
    `Service: ${serviceName}`,
    `Date: ${date}`,
    `Time: ${start} – ${end}`,
    `Duration: ${duration} minutes`,
    `Phone: ${phone}`,
    `Booking reference: ${bookingId}`,
    `Status: ${status}`,
    ...(stringValue(payload, "paymentStatus") ? [`Payment status: ${stringValue(payload, "paymentStatus").replace(/_/g, " ")}`] : []),
    ...(notes ? [`Notes: ${notes}`] : []),
  ].join("\n");
  const text = `Hello ${tenantName},\n\n${intro}\n\n${details}\n\nManage this appointment: ${url}\n\nBookit`;
  const htmlDetails = details.split("\n").map((line) => `<p style="margin:6px 0">${escapeHtml(line)}</p>`).join("");
  const html = `<main style="font:16px Arial,sans-serif;color:#222"><h2>${escapeHtml(heading)}</h2><p>Hello ${escapeHtml(tenantName)},</p><p>${escapeHtml(intro)}</p><section style="border:1px solid #ddd;border-radius:8px;padding:16px">${htmlDetails}</section><p><a href="${escapeHtml(url)}" style="display:inline-block;background:#293d2d;color:white;padding:12px 16px;border-radius:6px;text-decoration:none">Manage appointment</a></p><small>Bookit appointment notifications</small></main>`;
  return { subject, text, html };
}

function whatsappTemplate(type: NoticeType) {
  const key = type === "NEW_BOOKING" ? "WHATSAPP_TEMPLATE_NEW_BOOKING"
    : type === "APPOINTMENT_REMINDER" ? "WHATSAPP_TEMPLATE_APPOINTMENT_REMINDER"
      : type === "DAILY_SUMMARY" ? "WHATSAPP_TEMPLATE_DAILY_SUMMARY"
        : "WHATSAPP_TEMPLATE_BOOKING_STATUS";
  const defaults = {
    WHATSAPP_TEMPLATE_NEW_BOOKING: "bookit_new_booking",
    WHATSAPP_TEMPLATE_APPOINTMENT_REMINDER: "bookit_appointment_reminder",
    WHATSAPP_TEMPLATE_DAILY_SUMMARY: "bookit_daily_schedule",
    WHATSAPP_TEMPLATE_BOOKING_STATUS: "bookit_booking_status",
  };
  return process.env[key] || defaults[key];
}

function whatsappVariables(type: NoticeType, payload: Payload) {
  if (type === "DAILY_SUMMARY") {
    const appointments = arrayValue(payload, "appointments");
    const schedule = appointments.map((item, index) => `${index + 1}. ${stringValue(item, "customerName")} · ${stringValue(item, "serviceName")} · ${stringValue(item, "startTime")} · ${stringValue(item, "customerPhone")}`).join("\n");
    const compact = schedule.length > 900 ? `${appointments.length} appointments are scheduled. See the secure Bookit dashboard for the complete schedule.` : schedule || "No appointments scheduled today.";
    const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
    return [
      stringValue(payload, "tenantName"),
      stringValue(payload, "date"),
      String(numberValue(payload, "totalCount")),
      String(numberValue(payload, "confirmedCount")),
      String(numberValue(payload, "pendingCount")),
      compact,
      `${base}/dashboard/calendar`,
    ];
  }
  if (type === "APPOINTMENT_REMINDER") return [
    stringValue(payload, "tenantName"),
    stringValue(payload, "customerName"),
    stringValue(payload, "serviceName"),
    stringValue(payload, "date"),
    stringValue(payload, "startTime"),
    String(numberValue(payload, "durationMin")),
    stringValue(payload, "customerPhone"),
    stringValue(payload, "bookingId"),
  ];
  if (type === "BOOKING_STATUS") return [
    stringValue(payload, "tenantName"),
    stringValue(payload, "customerName"),
    stringValue(payload, "serviceName"),
    stringValue(payload, "date"),
    stringValue(payload, "status"),
    stringValue(payload, "bookingId"),
  ];
  return [
    stringValue(payload, "tenantName"),
    stringValue(payload, "customerName"),
    stringValue(payload, "serviceName"),
    stringValue(payload, "date"),
    stringValue(payload, "startTime"),
    stringValue(payload, "endTime"),
    stringValue(payload, "customerPhone"),
    stringValue(payload, "bookingId"),
    stringValue(payload, "status"),
  ];
}

async function sendEmailMessage(recipient: string, message: EmailMessage) {
  const emailProvider = getEmailProviderStatus();
  if (!emailProvider.configured) throw new ProviderError(emailProvider.setupMessage, false);
  const fromName = process.env.NOTIFICATION_FROM_NAME || "Bookit";
  if (emailProvider.provider === "gmail") {
    const user = process.env.GMAIL_USER;
    const appPassword = process.env.GMAIL_APP_PASSWORD;
    if (!user || !appPassword) throw new ProviderError(emailProvider.setupMessage, false);
    try {
      const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user, pass: appPassword.replace(/\s+/g, "") },
      });
      const result = await transporter.sendMail({
        from: { name: fromName, address: user },
        to: recipient,
        ...message,
      });
      return result.messageId ?? null;
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
        ? error.code
        : "";
      const retryable = ["ECONNECTION", "ETIMEDOUT", "ECONNRESET", "ESOCKET", "EDNS"].includes(code);
      const detail = error instanceof Error ? error.message : "Gmail SMTP delivery failed.";
      throw new ProviderError(`Gmail SMTP delivery failed: ${detail}`, retryable);
    }
  }

  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.NOTIFICATION_FROM_EMAIL;
  if (!apiKey || !fromEmail) throw new ProviderError(emailProvider.setupMessage, false);
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `${fromName} <${fromEmail}>`, to: [recipient], ...message }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ProviderError("Email provider could not be reached.", true);
  }
  const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
  if (!response.ok) throw new ProviderError(result.message || `Email provider returned HTTP ${response.status}.`, response.status === 429 || response.status >= 500);
  return result.id ?? null;
}

async function sendEmail(recipient: string, type: NoticeType, payload: Payload) {
  return sendEmailMessage(recipient, buildEmail(type, payload));
}

export async function sendTenantPasswordResetEmail(recipient: string, token: string) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const url = `${site}/reset-password?token=${encodeURIComponent(token)}`;
  const subject = "Reset your Bookit password";
  const text = `We received a request to reset the password for your Bookit account.\n\nUse this link within 30 minutes to choose a new password:\n${url}\n\nIf you did not request this, you can ignore this email.`;
  const html = `<main style="font:16px Arial,sans-serif;color:#222"><h2>Reset your Bookit password</h2><p>We received a request to reset the password for your Bookit account.</p><p><a href="${escapeHtml(url)}" style="display:inline-block;background:#293d2d;color:white;padding:12px 16px;border-radius:6px;text-decoration:none">Choose a new password</a></p><p>This link expires in 30 minutes and can only be used once.</p><p>If you did not request this, you can ignore this email.</p></main>`;
  return sendEmailMessage(recipient, { subject, text, html });
}

export async function sendPlatformAdminEmail(message: EmailMessage) {
  const admins = await db.user.findMany({
    where: { platformRole: "SUPER_ADMIN" },
    select: { email: true },
  });
  if (!admins.length) throw new Error("No SUPER_ADMIN email recipients are configured.");

  const results = await Promise.allSettled(
    admins.map(({ email }) => sendEmailMessage(email, message)),
  );
  const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failures.length) {
    throw new AggregateError(
      failures.map((failure) => failure.reason),
      `Could not send an email alert to ${failures.length} of ${admins.length} SUPER_ADMIN recipients.`,
    );
  }
}

async function sendWhatsApp(recipient: string, type: NoticeType, payload: Payload) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!accessToken || !phoneNumberId) throw new ProviderError("WhatsApp notifications are not configured (WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID are required).", false);
  let to: string;
  try {
    to = normalizeWhatsAppNumber(recipient);
  } catch (error) {
    throw new ProviderError(error instanceof Error ? error.message : "Invalid WhatsApp number.", false);
  }
  const version = process.env.WHATSAPP_API_VERSION || "v23.0";
  const bodyParameters = whatsappVariables(type, payload).map((text) => ({ type: "text", text: text.slice(0, 1024) }));
  let response: Response;
  try {
    response = await fetch(`https://graph.facebook.com/${encodeURIComponent(version)}/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "template",
        template: {
          name: whatsappTemplate(type),
          language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "en" },
          components: [{ type: "body", parameters: bodyParameters }],
        },
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ProviderError("WhatsApp provider could not be reached.", true);
  }
  const result = await response.json().catch(() => ({})) as { error?: { message?: string; code?: number }; messages?: { id?: string }[] };
  if (!response.ok) {
    const code = result.error?.code;
    const retryable = response.status === 429 || response.status >= 500 || code === 130429 || code === 131056;
    throw new ProviderError(result.error?.message || `WhatsApp provider returned HTTP ${response.status}.`, retryable);
  }
  return result.messages?.[0]?.id ?? null;
}

export async function deliverNotification(id: string) {
  const now = new Date();
  const claim = await db.notificationLog.updateMany({
    where: {
      id,
      OR: [
        { status: "PENDING", nextAttemptAt: { lte: now } },
        { status: "PROCESSING", updatedAt: { lt: new Date(+now - 5 * 60000) } },
      ],
    },
    data: { status: "PROCESSING", attemptCount: { increment: 1 }, errorMessage: null },
  });
  if (!claim.count) return false;
  const notification = await db.notificationLog.findUnique({ where: { id } });
  if (!notification || notification.status !== "PROCESSING") return false;

  if (notification.bookingId && notification.type === "APPOINTMENT_REMINDER") {
    const booking = await db.booking.findFirst({
      where: { id: notification.bookingId, tenantId: notification.tenantId, status: { in: [...BOOKING_STATUSES] } },
      select: { id: true, startsAt: true, createdAt: true },
    });
    if (!booking || +booking.startsAt - +booking.createdAt < 30 * 60000) {
      await db.notificationLog.update({ where: { id }, data: { status: "CANCELLED", errorMessage: "Reminder is no longer applicable." } });
      return false;
    }
  }

  const payload = (notification.payload && typeof notification.payload === "object" && !Array.isArray(notification.payload)
    ? notification.payload
    : {}) as Payload;
  try {
    const providerMessageId = notification.channel === "EMAIL"
      ? await sendEmail(notification.recipient, notification.type, payload)
      : await sendWhatsApp(notification.recipient, notification.type, payload);
    await db.notificationLog.update({
      where: { id },
      data: { status: "SENT", providerMessageId, sentAt: new Date(), errorMessage: null },
    });
    return true;
  } catch (error) {
    const failure = error instanceof ProviderError ? error : new ProviderError("Unexpected notification delivery error.", true);
    const retry = failure.retryable && notification.attemptCount < MAX_ATTEMPTS;
    const delayMinutes = Math.min(60, 2 ** Math.max(0, notification.attemptCount - 1));
    await db.notificationLog.update({
      where: { id },
      data: {
        status: retry ? "PENDING" : "FAILED",
        errorMessage: failure.message.slice(0, 1000),
        nextAttemptAt: retry ? new Date(Date.now() + delayMinutes * 60000) : notification.nextAttemptAt,
      },
    });
    console.error("Notification delivery failed", { id, type: notification.type, channel: notification.channel, retry, error: failure.message });
    return false;
  }
}

export async function runNotificationJobs(now = new Date()) {
  const staleProcessingBefore = new Date(+now - 5 * 60000);
  const tenants = await db.tenant.findMany({
    select: { id: true, name: true, email: true, whatsapp: true, timezone: true, slug: true },
  });

  let queued = 0;
  for (const tenant of tenants) {
    const preferences = await getOrCreateNotificationPreferences(tenant);
    if (!preferences.dailySummaryEnabled) continue;
    const localNow = localDateTime(now, preferences.timezone);
    const currentTime = `${localNow.hour}:${localNow.minute}`;
    if (currentTime < preferences.dailySummaryTime) continue;

    const start = localDateTimeToUtc(localNow.date, "00:00", preferences.timezone);
    const end = localDateTimeToUtc(addLocalDay(localNow.date), "00:00", preferences.timezone);
    const appointments = await db.booking.findMany({
      where: {
        tenantId: tenant.id,
        startsAt: { gte: start, lt: end },
        status: preferences.includePending ? { in: ["PENDING", "CONFIRMED"] } : "CONFIRMED",
      },
      include: { service: { select: { name: true } }, customer: { select: { name: true, phone: true } } },
      orderBy: { startsAt: "asc" },
      take: 500,
    });
    const payload: Payload = {
      tenantName: tenant.name,
      tenantTimezone: preferences.timezone,
      tenantSlug: tenant.slug,
      date: localNow.date,
      totalCount: appointments.length,
      confirmedCount: appointments.filter((booking) => booking.status === "CONFIRMED").length,
      pendingCount: appointments.filter((booking) => booking.status === "PENDING").length,
      appointments: appointments.map((booking) => ({
        customerName: booking.customer.name,
        customerPhone: booking.customer.phone,
        serviceName: booking.service.name,
        startTime: formattedTime(booking.startsAt, preferences.timezone),
        endTime: formattedTime(booking.endsAt, preferences.timezone),
        status: booking.status,
        bookingId: booking.id,
        notes: booking.notes ?? "",
      })),
    };
    for (const { channel, recipient } of recipientsFor("DAILY_SUMMARY", preferences)) {
      const log = await createLog({
        tenantId: tenant.id,
        type: "DAILY_SUMMARY",
        channel,
        recipient,
        idempotencyKey: `${tenant.id}:DAILY_SUMMARY:${localNow.date}:${channel}`,
        scheduledAt: now,
        payload,
      });
      if (log) queued++;
    }
  }

  const nowForReminder = now;
  const reminders = await db.booking.findMany({
    where: {
      status: { in: [...BOOKING_STATUSES] },
      startsAt: { gte: new Date(+nowForReminder + 29 * 60000), lt: new Date(+nowForReminder + 31 * 60000) },
    },
    select: { id: true },
  });
  for (const booking of reminders) await queueBookingNotification(booking.id, "APPOINTMENT_REMINDER");

  const due = await db.notificationLog.findMany({
    where: {
      OR: [
        { status: "PENDING", nextAttemptAt: { lte: now } },
        { status: "PROCESSING", updatedAt: { lt: staleProcessingBefore } },
      ],
    },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
    take: 100,
    select: { id: true },
  });
  const results = await Promise.all(due.map(({ id }) => deliverNotification(id)));
  return { tenants: tenants.length, reminders: reminders.length, queued, attempted: results.length };
}

function addLocalDay(date: string) {
  return new Date(Date.parse(`${date}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
}

function localDateTimeToUtc(date: string, time: string, timezone: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(guess));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const renderedAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return new Date(guess - (renderedAsUtc - guess));
}
