"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { RESERVED } from "@/lib/util";
const opt = z.string().trim().max(200).optional().transform((v) => v || null);
const validTimezone = (value: string) => {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; }
};
const S = z.object({ name: z.string().trim().min(2).max(80), slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,40}$/, "Page link: 3-40 letters, numbers or dashes"), description: z.string().trim().max(1000).optional().transform((v) => v || null), category: opt, city: opt, phone: opt, email: opt, whatsapp: opt, instagram: opt, timezone: z.string().refine(validTimezone, "Choose a valid timezone."), slotMinutes: z.coerce.number().refine((n) => [15, 30, 60].includes(n)), minNoticeMinutes: z.coerce.number().int().min(0).max(10080) });
export async function saveProfile(_: { error?: string; ok?: boolean }, fd: FormData) {
  const { tid, tenant } = await requireOwner(); const p = S.safeParse(Object.fromEntries(fd)); if (!p.success) return { error: p.error.issues[0].message };
  if (p.data.slug !== tenant.slug) return { error: "Business page links cannot be changed because existing links may already be shared." };
  if (RESERVED.includes(p.data.slug)) return { error: "That page link is reserved." };
  const clash = await db.tenant.findFirst({ where: { slug: p.data.slug, id: { not: tid } } }); if (clash) return { error: "That page link is already taken." };
  await db.tenant.update({ where: { id: tid }, data: { ...p.data, autoConfirm: fd.get("autoConfirm") === "on" } }); revalidatePath("/", "layout"); return { ok: true };
}
