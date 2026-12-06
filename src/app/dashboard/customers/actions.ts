"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTenant } from "@/lib/auth";
import { db } from "@/lib/db";
import { phone } from "@/lib/util";

const customerSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(100),
  phone,
  email: z.union([z.literal(""), z.string().trim().email()]).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function saveCustomer(_: { error?: string; ok?: boolean }, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  const { tid } = await requireTenant();
  const parsed = customerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { id, ...data } = parsed.data;
  try {
    if (id) {
      const result = await db.customer.updateMany({
        where: { id, tenantId: tid },
        data: { ...data, email: data.email || null, notes: data.notes || null },
      });
      if (!result.count) return { error: "Customer not found." };
    } else {
      await db.customer.create({
        data: { ...data, email: data.email || null, notes: data.notes || null, tenantId: tid },
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "A customer with that phone number already exists in this business." };
    }
    throw error;
  }

  revalidatePath("/dashboard/customers");
  return { ok: true };
}
