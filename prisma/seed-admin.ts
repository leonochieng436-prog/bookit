import bcrypt from "bcryptjs";
import { PrismaClient, PlatformRole } from "@prisma/client";
import { loadEnvConfig } from "@next/env";
import { z } from "zod";

loadEnvConfig(process.cwd());
const db = new PrismaClient();
const AdminInput = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(12).max(200),
});

async function seedAdmin() {
  const parsed = AdminInput.safeParse({
    email: process.env.SEED_ADMIN_EMAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
  });
  if (!parsed.success) throw new Error("Set a valid SEED_ADMIN_EMAIL and a SEED_ADMIN_PASSWORD of at least 12 characters.");
  const existing = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    if (existing.platformRole !== PlatformRole.SUPER_ADMIN) {
      throw new Error("That email already belongs to a non-admin account. Choose a dedicated admin email.");
    }
    console.log("The configured SUPER_ADMIN already exists; no changes made.");
    return;
  }
  await db.user.create({
    data: {
      email: parsed.data.email,
      name: "Platform administrator",
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      platformRole: PlatformRole.SUPER_ADMIN,
    },
  });
  console.log("Created the first SUPER_ADMIN.");
}

seedAdmin().catch((error: unknown) => {
  console.error("Could not seed the platform administrator:", error);
  process.exitCode = 1;
}).finally(async () => {
  await db.$disconnect();
});
