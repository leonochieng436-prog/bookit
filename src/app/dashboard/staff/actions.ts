"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertMemberCapacity, SubscriptionLimitError } from "@/lib/subscription-entitlements";

export async function addStaff(_: { error?: string; ok?: boolean }, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  const { tid } = await requireOwner();
  const parsed = z.object({ email: z.string().trim().toLowerCase().email() }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Enter a valid email address." };
  const user = await db.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (!user) return { error: "No Bookit account uses that email. Staff accounts must be registered before they can be added." };
  try {
    await db.$transaction(async (tx) => {
      const existing = await tx.tenantMember.findUnique({
        where: { tenantId_userId: { tenantId: tid, userId: user.id } },
        select: { id: true },
      });
      if (existing) throw new Error("ALREADY_MEMBER");
      await assertMemberCapacity(tx, tid);
      await tx.tenantMember.create({ data: { tenantId: tid, userId: user.id, role: "STAFF" } });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "This account is already a member of this business." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { error: "The team changed while you were adding a member. Refresh and try again." };
    }
    if (error instanceof SubscriptionLimitError) {
      return { error: "This plan has reached its team-member limit. Upgrade the plan to add another member." };
    }
    if (error instanceof Error && error.message === "ALREADY_MEMBER") {
      return { error: "This account is already a member of this business." };
    }
    throw error;
  }
  revalidatePath("/dashboard/staff");
  return { ok: true };
}

export async function removeStaff(fd: FormData) {
  const { tid } = await requireOwner();
  const id = z.string().min(1).parse(fd.get("id"));
  await db.tenantMember.deleteMany({ where: { id, tenantId: tid, role: "STAFF" } });
  revalidatePath("/dashboard/staff");
}
