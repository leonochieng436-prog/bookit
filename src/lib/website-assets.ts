import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";

export async function storeWebsiteAsset(file: File, tenantId: string, section: string) {
  if (file.size === 0) throw new Error("Choose an image file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be 5MB or smaller.");
  const buffer = Buffer.from(await file.arrayBuffer());
  let metadata;
  try { metadata = await sharp(buffer).metadata(); } catch { throw new Error("Upload a valid JPEG, PNG or WebP image."); }
  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) throw new Error("Upload a valid JPEG, PNG or WebP image.");
  if (!metadata.width || !metadata.height || metadata.width > 12000 || metadata.height > 12000) throw new Error("Image dimensions are invalid.");
  const extension = metadata.format === "jpeg" ? "jpg" : metadata.format;
  const safeSection = section.replace(/[^a-z0-9-]/gi, "").slice(0, 20) || "website";
  const key = `uploads/tenants/${tenantId}/website/${safeSection}/${randomUUID()}.${extension}`;
  const diskPath = path.join(process.cwd(), "public", key);
  await mkdir(path.dirname(diskPath), { recursive: true });
  await writeFile(diskPath, buffer, { flag: "wx" });
  return { url: `/${key}`, key };
}

export async function removeWebsiteAsset(keyOrUrl: string | null | undefined) {
  if (!keyOrUrl) return;
  const key = keyOrUrl.startsWith("/") ? keyOrUrl.slice(1) : keyOrUrl;
  if (!/^uploads\/tenants\/[^/]+\/website\/[^/]+\/[^/]+$/.test(key)) return;
  await unlink(path.join(process.cwd(), "public", key)).catch(() => undefined);
}
