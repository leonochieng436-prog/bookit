"use server";

import { PlatformRole, Prisma, TenantStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAuditLog, requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { RESERVED } from "@/lib/util";

const IdSchema = z.string().cuid();
const ReasonSchema = z.string().trim().min(8).max(500);
const TenantIdSchema = z.object({ tenantId: IdSchema });
const HoursSchema = z.array(z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startMinute: z.number().int().min(0).max(1439),
  endMinute: z.number().int().min(1).max(1440),
}).refine((hours) => hours.endMinute > hours.startMinute)).max(7);

export async function suspendTenant(data: FormData) {
  const actor = await requirePlatformAdmin("SUPER_ADMIN");
  const parsed = z.object({ tenantId: IdSchema, reason: ReasonSchema }).safeParse(Object.fromEntries(data));
  if (!parsed.success) throw new Error("A valid business and suspension reason are required.");
  const tenant = await db.tenant.findUnique({ where: { id: parsed.data.tenantId }, select: { id: true } });
  if (!tenant) throw new Error("Business not found.");
  await db.$transaction(async (tx) => {
    await tx.tenant.update({ where: { id: tenant.id }, data: { status: TenantStatus.SUSPENDED, suspendedAt: new Date(), suspendReason: parsed.data.reason } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "TENANT_SUSPENDED", entity: "Tenant", entityId: tenant.id, tenantId: tenant.id, reason: parsed.data.reason } });
  });
  revalidatePath("/admin/businesses");
  revalidatePath(`/admin/businesses/${tenant.id}`);
}

export async function reactivateTenant(data: FormData) {
  const actor = await requirePlatformAdmin("SUPER_ADMIN");
  const parsed = TenantIdSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) throw new Error("A valid business is required.");
  const tenant = await db.tenant.findUnique({ where: { id: parsed.data.tenantId }, select: { id: true } });
  if (!tenant) throw new Error("Business not found.");
  await db.$transaction(async (tx) => {
    await tx.tenant.update({ where: { id: tenant.id }, data: { status: TenantStatus.ACTIVE, suspendedAt: null, suspendReason: null } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "TENANT_REACTIVATED", entity: "Tenant", entityId: tenant.id, tenantId: tenant.id } });
  });
  revalidatePath("/admin/businesses");
  revalidatePath(`/admin/businesses/${tenant.id}`);
}

export async function editTenantSlug(data: FormData) {
  const actor = await requirePlatformAdmin("SUPER_ADMIN");
  const parsed = z.object({ tenantId: IdSchema, slug: z.string().trim().min(2).max(40).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) }).safeParse(Object.fromEntries(data));
  if (!parsed.success || RESERVED.includes(parsed.data.slug)) throw new Error("Enter a valid, non-reserved business slug.");
  const tenant = await db.tenant.findUnique({ where: { id: parsed.data.tenantId }, select: { id: true, slug: true } });
  if (!tenant) throw new Error("Business not found.");
  if (tenant.slug !== parsed.data.slug && await db.tenant.findUnique({ where: { slug: parsed.data.slug }, select: { id: true } })) throw new Error("That slug is already in use.");
  await db.$transaction(async (tx) => {
    await tx.tenant.update({ where: { id: tenant.id }, data: { slug: parsed.data.slug } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "TENANT_SLUG_CHANGED", entity: "Tenant", entityId: tenant.id, tenantId: tenant.id, metadata: { from: tenant.slug, to: parsed.data.slug } } });
  });
  revalidatePath(`/admin/businesses/${tenant.id}`);
}

export async function changePlatformRole(data: FormData) {
  const actor = await requirePlatformAdmin("SUPER_ADMIN");
  const parsed = z.object({ userId: IdSchema, platformRole: z.nativeEnum(PlatformRole) }).safeParse(Object.fromEntries(data));
  if (!parsed.success || parsed.data.userId === actor.id && parsed.data.platformRole !== PlatformRole.SUPER_ADMIN) throw new Error("You cannot demote yourself.");
  await db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, platformRole: true } });
    if (!target) throw new Error("User not found.");
    if (target.platformRole === PlatformRole.SUPER_ADMIN && parsed.data.platformRole !== PlatformRole.SUPER_ADMIN) {
      const count = await tx.user.count({ where: { platformRole: PlatformRole.SUPER_ADMIN } });
      if (count <= 1) throw new Error("The last SUPER_ADMIN cannot be demoted.");
    }
    await tx.user.update({ where: { id: target.id }, data: { platformRole: parsed.data.platformRole } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "PLATFORM_ROLE_CHANGED", entity: "User", entityId: target.id, metadata: { from: target.platformRole, to: parsed.data.platformRole } } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/admin/users");
}

export async function revealTenantContacts(_: { contacts?: { booking: string; customer: string; phone: string; email: string | null }[]; error?: string }, data: FormData): Promise<{ contacts?: { booking: string; customer: string; phone: string; email: string | null }[]; error?: string }> {
  const actor = await requirePlatformAdmin("SUPER_ADMIN");
  const parsed = z.object({ tenantId: IdSchema, reason: ReasonSchema }).safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: "Enter a reason of at least 8 characters." };
  const tenant = await db.tenant.findUnique({ where: { id: parsed.data.tenantId }, select: { id: true } });
  if (!tenant) return { error: "Business not found." };
  const bookings = await db.booking.findMany({
    where: { tenantId: tenant.id },
    include: { customer: { select: { name: true, phone: true, email: true } } },
    orderBy: { startsAt: "desc" },
    take: 100,
  });
  await createAuditLog({
    actorId: actor.id,
    action: "CUSTOMER_CONTACTS_REVEALED",
    entity: "Booking",
    tenantId: tenant.id,
    reason: parsed.data.reason,
    metadata: { recordCount: bookings.length },
  });
  return { contacts: bookings.map((booking) => ({ booking: booking.id, customer: booking.customer.name, phone: booking.customer.phone, email: booking.customer.email })) };
}

export async function updatePlatformSettings(data: FormData) {
  const actor = await requirePlatformAdmin("SUPER_ADMIN");
  const schema = z.object({
    platformName: z.string().trim().min(2).max(80),
    supportEmail: z.string().trim().email().max(254).or(z.literal("")),
    manualPaymentInstructions: z.string().trim().min(10).max(2000),
    defaultTimezone: z.string().trim().min(1).max(100),
    defaultSlotInterval: z.coerce.number().int().min(5).max(240),
    defaultBusinessHours: z.string().max(5000),
    registrationOpen: z.enum(["true", "false"]),
    maintenanceMode: z.enum(["true", "false"]),
    maintenanceMessage: z.string().trim().min(2).max(300),
  }).safeParse(Object.fromEntries(data));
  if (!schema.success) throw new Error("The platform settings are invalid.");
  let hoursValue: unknown;
  try {
    hoursValue = JSON.parse(schema.data.defaultBusinessHours);
  } catch {
    throw new Error("Business hours must be valid JSON.");
  }
  const hours = HoursSchema.safeParse(hoursValue);
  if (!hours.success) throw new Error("Business hours must have valid day and minute values.");
  try {
    new Intl.DateTimeFormat("en", { timeZone: schema.data.defaultTimezone });
  } catch {
    throw new Error("Enter a valid IANA timezone.");
  }
  const settings = {
    platformName: schema.data.platformName,
    supportEmail: schema.data.supportEmail,
    manualPaymentInstructions: schema.data.manualPaymentInstructions,
    defaultTimezone: schema.data.defaultTimezone,
    defaultSlotInterval: schema.data.defaultSlotInterval,
    defaultBusinessHours: hours.data,
    registrationOpen: schema.data.registrationOpen === "true",
    maintenanceMode: schema.data.maintenanceMode === "true",
    maintenanceMessage: schema.data.maintenanceMessage,
  };
  await db.$transaction(async (tx) => {
    for (const [key, value] of Object.entries(settings)) {
      await tx.platformSetting.upsert({
        where: { key },
        create: { key, value: value as Prisma.InputJsonValue },
        update: { value: value as Prisma.InputJsonValue },
      });
    }
    await tx.auditLog.create({ data: { actorId: actor.id, action: "PLATFORM_SETTINGS_UPDATED", entity: "PlatformSetting", metadata: { keys: Object.keys(settings) } } });
  });
  revalidatePath("/admin/settings");
}
