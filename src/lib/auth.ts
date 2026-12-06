import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
const key = () => new TextEncoder().encode(process.env.AUTH_SECRET!);
export const COOKIE = "bookit_session";
export type Session = { uid: string; tid: string; sv: number };
export async function createSession(s: Omit<Session, "sv">) {
  const user = await db.user.findUnique({ where: { id: s.uid }, select: { sessionVersion: true } });
  if (!user) throw new Error("Cannot create a tenant session for a missing user.");
  const t = await new SignJWT({ uid: s.uid, tid: s.tid, sv: user.sessionVersion }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("14d").sign(key());
  (await cookies()).delete("bookit_admin_session");
  (await cookies()).set(COOKIE, t, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 14 * 86400 });
}
export async function getSession(): Promise<Session | null> {
  const t = (await cookies()).get(COOKIE)?.value; if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, key());
    if (typeof payload.uid !== "string" || typeof payload.tid !== "string") return null;
    if (payload.sv !== undefined && (typeof payload.sv !== "number" || !Number.isSafeInteger(payload.sv) || payload.sv < 0)) return null;
    return { uid: payload.uid, tid: payload.tid, sv: typeof payload.sv === "number" ? payload.sv : 0 };
  } catch { return null; }
}
/** Tenant isolation: the tenant id ALWAYS comes from here (verified membership), never from form data or the URL. */
export async function requireTenant() {
  const s = await getSession(); if (!s) redirect("/login");
  const m = await db.tenantMember.findUnique({
    where: { tenantId_userId: { tenantId: s.tid, userId: s.uid } },
    include: { tenant: true, user: { select: { sessionVersion: true } } },
  });
  if (!m) redirect("/login");
  if (m.user.sessionVersion !== s.sv) redirect("/login");
  if (m.tenant.status === "SUSPENDED") redirect("/dashboard/suspended");
  return { uid: s.uid, tid: s.tid, role: m.role, tenant: m.tenant };
}

export async function requireOwner() {
  const session = await requireTenant();
  if (session.role !== "OWNER") redirect("/dashboard");
  return session;
}
