"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner, requireTenant } from "@/lib/auth";
import { removeServiceImage, storeServiceImage } from "@/lib/service-images";

const S = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
  durationMin: z.coerce.number().int().min(5).max(720),
  bufferMin: z.coerce.number().int().min(0).max(240),
  priceKes: z.coerce.number().int().min(0).max(10_000_000),
  active: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export async function saveService(fd: FormData) {
  const { tid } = await requireOwner();
  const parsed = S.safeParse({
    ...Object.fromEntries(fd),
    active: fd.get("active") === "false" ? "false" : "true",
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid service details.");
  const id = String(fd.get("id") || "");
  const removeImage = fd.get("removeImage") === "true";
  const image = fd.get("image");
  const existing = id ? await db.service.findFirst({ where: { id, tenantId: tid } }) : null;
  if (id && !existing) throw new Error("Service not found.");

  let data = parsed.data;
  let stored: Awaited<ReturnType<typeof storeServiceImage>> | null = null;
  const serviceId = existing?.id ?? `new-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  if (image instanceof File && image.size > 0) {
    try {
      stored = await storeServiceImage(image, tid, serviceId);
    } catch (error) {
      throw error instanceof Error ? error : new Error("Image upload failed.");
    }
  }

  try {
    if (existing) {
      await db.service.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...(stored ? { imageUrl: stored.url, imageStorageKey: stored.key } : {}),
          ...(removeImage && !stored ? { imageUrl: null, imageStorageKey: null } : {}),
        },
      });
    } else {
      const created = await db.service.create({
        data: { ...data, tenantId: tid, ...(stored ? { imageUrl: stored.url, imageStorageKey: stored.key } : {}) },
        select: { id: true, imageStorageKey: true },
      });
      if (stored) {
        const finalKey = stored.key.replace(serviceId, created.id);
        if (finalKey !== stored.key) {
          const fs = await import("fs/promises");
          const path = await import("path");
          const oldPath = path.join(process.cwd(), "public", stored.key);
          const newPath = path.join(process.cwd(), "public", finalKey);
          await fs.mkdir(path.dirname(newPath), { recursive: true });
          await fs.rename(oldPath, newPath).catch(() => undefined);
          await db.service.update({ where: { id: created.id }, data: { imageUrl: `/${finalKey}`, imageStorageKey: finalKey } });
        }
      }
    }
  } catch (error) {
    if (stored) await removeServiceImage(stored.key);
    throw error;
  }

  if (existing && (stored || removeImage) && existing.imageStorageKey && existing.imageStorageKey !== stored?.key) {
    await removeServiceImage(existing.imageStorageKey);
  }
  revalidatePath("/", "layout");
}

export async function toggleService(fd: FormData) {
  const { tid } = await requireOwner(); const id = String(fd.get("id"));
  const s = await db.service.findFirst({ where: { id, tenantId: tid } }); if (s) await db.service.update({ where: { id }, data: { active: !s.active } });
  revalidatePath("/", "layout");
}

export async function duplicateService(fd: FormData) {
  const { tid } = await requireOwner();
  const id = String(fd.get("id") || "");
  const source = await db.service.findFirst({ where: { id, tenantId: tid } });
  if (!source) throw new Error("Service not found.");
  await db.service.create({
    data: {
      tenantId: tid,
      name: `${source.name.slice(0, 74)} (Copy)`,
      description: source.description,
      durationMin: source.durationMin,
      bufferMin: source.bufferMin,
      priceKes: source.priceKes,
      active: false,
      imageUrl: source.imageUrl,
      imageStorageKey: null,
    },
  });
  revalidatePath("/", "layout");
}

export async function archiveService(fd: FormData) {
  const { tid } = await requireOwner();
  const id = String(fd.get("id") || "");
  const service = await db.service.findFirst({ where: { id, tenantId: tid }, include: { _count: { select: { bookings: true } } } });
  if (!service) throw new Error("Service not found.");
  if (service._count.bookings > 0) {
    await db.service.update({ where: { id }, data: { archived: true, active: false } });
  } else {
    if (service.imageStorageKey) await removeServiceImage(service.imageStorageKey);
    await db.service.delete({ where: { id } });
  }
  revalidatePath("/", "layout");
}
