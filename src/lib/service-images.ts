import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = new Set(["jpeg", "png", "webp"]);

export type StoredServiceImage = { url: string; key: string };

export async function storeServiceImage(file: File, tenantId: string, serviceId: string): Promise<StoredServiceImage> {
  if (!file || file.size === 0) throw new Error("Choose an image file.");
  if (file.size > MAX_SIZE) throw new Error("Image must be 5MB or smaller.");

  const buffer = Buffer.from(await file.arrayBuffer());
  let metadata: { format?: string; width?: number; height?: number };
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new Error("Upload a valid JPEG, PNG or WebP image.");
  }
  if (!metadata.format || !ALLOWED.has(metadata.format)) throw new Error("Upload a valid JPEG, PNG or WebP image.");
  if (!metadata.width || !metadata.height || metadata.width > 12000 || metadata.height > 12000) {
    throw new Error("Image dimensions are invalid.");
  }

  const extension = metadata.format === "jpeg" ? "jpg" : metadata.format;
  const key = `uploads/tenants/${tenantId}/services/${serviceId}/${randomUUID()}.${extension}`;
  const diskPath = path.join(process.cwd(), "public", key);
  await mkdir(path.dirname(diskPath), { recursive: true });
  await writeFile(diskPath, buffer, { flag: "wx" });
  return { url: `/${key}`, key };
}

export async function removeServiceImage(key: string | null | undefined) {
  if (!key || !/^uploads\/tenants\/[^/]+\/services\/[^/]+\/[^/]+$/.test(key)) return;
  await unlink(path.join(process.cwd(), "public", key)).catch(() => undefined);
}
