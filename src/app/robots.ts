import type { MetadataRoute } from "next";
import { getCanonicalUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const sitemapUrl = getCanonicalUrl("/sitemap.xml");

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api"] },
    ...(sitemapUrl ? { sitemap: sitemapUrl.toString() } : {}),
  };
}
