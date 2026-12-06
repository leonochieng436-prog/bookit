"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { defaultWebsiteConfig, websiteConfigSchema } from "@/lib/website-config";
import { removeWebsiteAsset, storeWebsiteAsset } from "@/lib/website-assets";

async function websiteForOwner() {
  const session = await requireOwner();
  let website = await db.tenantWebsite.findUnique({ where: { tenantId: session.tid } });
  if (!website) {
    website = await db.tenantWebsite.create({
      data: { tenantId: session.tid, draftConfig: defaultWebsiteConfig(session.tenant) as unknown as Prisma.InputJsonValue },
    });
  }
  return { session, website };
}

export async function saveWebsiteDraft(config: unknown) {
  const { session, website } = await websiteForOwner();
  const parsed = websiteConfigSchema.safeParse(config);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid website configuration.");
  await db.tenantWebsite.update({
    where: { id: website.id, tenantId: session.tid },
    data: { draftConfig: parsed.data as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function publishWebsite() {
  const { session, website } = await websiteForOwner();
  const draft = websiteConfigSchema.safeParse(website.draftConfig);
  if (!draft.success) throw new Error("Fix the website draft before publishing.");
  await db.tenantWebsite.update({
    where: { id: website.id, tenantId: session.tid },
    data: {
      publishedConfig: draft.data as unknown as Prisma.InputJsonValue,
      publishedAt: new Date(),
    },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function discardWebsiteDraft() {
  const { session, website } = await websiteForOwner();
  const fallback = website.publishedConfig ?? defaultWebsiteConfig(session.tenant);
  const parsed = websiteConfigSchema.safeParse(fallback);
  await db.tenantWebsite.update({
    where: { id: website.id, tenantId: session.tid },
    data: { draftConfig: (parsed.success ? parsed.data : defaultWebsiteConfig(session.tenant)) as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function resetWebsiteTheme() {
  const { session, website } = await websiteForOwner();
  const draft = websiteConfigSchema.safeParse(website.draftConfig);
  if (!draft.success) throw new Error("Invalid current website draft.");
  draft.data.brand = defaultWebsiteConfig(session.tenant).brand;
  await db.tenantWebsite.update({
    where: { id: website.id, tenantId: session.tid },
    data: { draftConfig: draft.data as unknown as Prisma.InputJsonValue },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function uploadWebsiteImage(formData: FormData) {
  const session = await requireOwner();
  const section = String(formData.get("section") || "hero");
  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("Choose an image to upload.");
  return storeWebsiteAsset(file, session.tid, section);
}
