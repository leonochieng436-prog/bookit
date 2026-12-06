"use server";

import { redirect } from "next/navigation";
import { createSession, requireTenant } from "@/lib/auth";
import { db } from "@/lib/db";

export async function switchTenant(fd: FormData) {
  const { uid } = await requireTenant();
  const tenantId = String(fd.get("tenantId") ?? "");
  const membership = await db.tenantMember.findUnique({
    where: { tenantId_userId: { tenantId, userId: uid } },
    select: { tenantId: true },
  });
  if (!membership) redirect("/dashboard");
  await createSession({ uid, tid: membership.tenantId });
  redirect("/dashboard");
}
