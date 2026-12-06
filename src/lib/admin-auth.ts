import { PlatformRole } from "@prisma/client";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";

export const ADMIN_COOKIE = "bookit_admin_session";
const lifetimeSeconds = 8 * 60 * 60;

function authKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET must be configured.");
  return new TextEncoder().encode(secret);
}

export async function createAdminSession(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  if (!user) throw new Error("Cannot create a platform admin session for a missing user.");
  const token = await new SignJWT({ aid: userId, kind: "platform-admin", sv: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(`${lifetimeSeconds}s`)
    .sign(authKey());
  const cookieStore = await cookies();
  cookieStore.delete("bookit_session");
  cookieStore.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: lifetimeSeconds,
  });
}

export async function getPlatformAdmin() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const key = authKey();
  let userId: string | null = null;
  let sessionVersion = 0;
  try {
    const { payload } = await jwtVerify(token, key);
    if (payload.kind === "platform-admin" && typeof payload.aid === "string") userId = payload.aid;
    if (payload.sv !== undefined && (typeof payload.sv !== "number" || !Number.isSafeInteger(payload.sv) || payload.sv < 0)) return null;
    if (typeof payload.sv === "number") sessionVersion = payload.sv;
  } catch {
    return null;
  }
  if (!userId) return null;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, platformRole: true, sessionVersion: true },
  });
  if (!user || user.sessionVersion !== sessionVersion || !["SUPER_ADMIN", "SUPPORT"].includes(user.platformRole)) return null;
  return user;
}

export async function requirePlatformAdmin(minRole: "SUPPORT" | "SUPER_ADMIN" = "SUPPORT") {
  const user = await getPlatformAdmin();
  if (!user) redirect("/admin/login");
  if (minRole === "SUPER_ADMIN" && user.platformRole !== PlatformRole.SUPER_ADMIN) redirect("/admin");
  return user;
}

export async function createAuditLog(input: {
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  tenantId?: string | null;
  reason?: string | null;
  metadata?: object | null;
  ip?: string | null;
}) {
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      tenantId: input.tenantId ?? null,
      reason: input.reason ?? null,
      metadata: input.metadata ?? undefined,
      ip: input.ip ?? null,
    },
  });
}
