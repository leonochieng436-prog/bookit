const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function getConfiguredSiteUrl(): URL | undefined {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!configuredSiteUrl) return undefined;

  const siteUrl = new URL(configuredSiteUrl);
  if (!["http:", "https:"].includes(siteUrl.protocol)) {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.");
  }

  return siteUrl;
}

export function getCanonicalUrl(path: string): URL | undefined {
  const siteUrl = getConfiguredSiteUrl();
  if (!siteUrl || LOCAL_HOSTS.has(siteUrl.hostname)) return undefined;

  return new URL(path.replace(/^\/+/, ""), new URL("/", siteUrl));
}

export function getSitemapBaseUrl(): URL {
  const siteUrl = getConfiguredSiteUrl();
  if (!siteUrl) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be configured to generate the sitemap.");
  }
  if (process.env.NODE_ENV === "production" && LOCAL_HOSTS.has(siteUrl.hostname)) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be the public production URL.");
  }

  return new URL("/", siteUrl);
}
