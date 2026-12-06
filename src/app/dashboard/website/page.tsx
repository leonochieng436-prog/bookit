import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { defaultWebsiteConfig, websiteConfigSchema } from "@/lib/website-config";
import WebsiteEditor from "./WebsiteEditor";

export default async function WebsiteCustomization() {
  const { tid, tenant } = await requireOwner();
  let website = await db.tenantWebsite.findUnique({ where: { tenantId: tid } });
  if (!website) {
    website = await db.tenantWebsite.create({
      data: { tenantId: tid, draftConfig: defaultWebsiteConfig(tenant) as never },
    });
  }
  const services = await db.service.findMany({
    where: { tenantId: tid, active: true, archived: false },
    select: { id: true, name: true, description: true, durationMin: true, priceKes: true, imageUrl: true },
    orderBy: { createdAt: "asc" },
  });
  const fallback = defaultWebsiteConfig(tenant);
  const parsed = websiteConfigSchema.safeParse(website.draftConfig);
  const config = parsed.success ? parsed.data : fallback;

  return <WebsiteEditor
    initial={config}
    tenant={{
      slug: tenant.slug,
      name: tenant.name,
      description: tenant.description,
      category: tenant.category,
      city: tenant.city,
      phone: tenant.phone,
      email: tenant.email,
      whatsapp: tenant.whatsapp,
      instagram: tenant.instagram,
      logoUrl: tenant.logoUrl,
    }}
    services={services}
    publishedAt={website.publishedAt?.toISOString() ?? null}
    updatedAt={website.updatedAt.toISOString()}
  />;
}
