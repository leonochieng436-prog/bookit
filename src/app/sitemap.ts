import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { getSitemapBaseUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSitemapBaseUrl();

  const tenants = await db.tenant.findMany({
    where: { status: "ACTIVE", website: { is: { publishedAt: { not: null } } } },
    select: { slug: true },
    orderBy: { slug: "asc" },
  });

  return [
    { url: siteUrl.toString() },
    ...tenants.map(({ slug }) => ({
      url: new URL(encodeURIComponent(slug), siteUrl).toString(),
    })),
  ];
}
