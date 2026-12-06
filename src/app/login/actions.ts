"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { createSession, COOKIE } from "@/lib/auth";
export async function login(_: { error?: string }, fd: FormData) {
  const u = await db.user.findUnique({ where: { email: String(fd.get("email") ?? "").toLowerCase().trim() }, include: { members: true } });
  if (!u || !u.members[0] || !(await bcrypt.compare(String(fd.get("password") ?? ""), u.passwordHash))) return { error: "Invalid email or password." };
  await createSession({ uid: u.id, tid: u.members[0].tenantId }); redirect("/dashboard");
}
export async function logout() { (await cookies()).delete(COOKIE); redirect("/login"); }
