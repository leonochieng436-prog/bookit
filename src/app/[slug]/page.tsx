import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { kes } from "@/lib/util";
import WebsiteRenderer from "@/components/WebsiteRenderer";
import { defaultWebsiteConfig, websiteConfigSchema } from "@/lib/website-config";
import { getCanonicalUrl } from "@/lib/seo";
type Props = { params: Promise<{ slug: string }> };
const get = (slug: string) => db.tenant.findUnique({ where: { slug }, include: { services: { where: { active: true, archived: false }, orderBy: { createdAt: "asc" } } } });
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const tenant = await db.tenant.findUnique({
    where: { slug },
    select: {
      name: true,
      description: true,
      status: true,
      website: { select: { publishedAt: true } },
    },
  });
  if (!tenant) return { robots: { index: false, follow: false } };
  if (tenant.status === "SUSPENDED") {
    return {
      title: "This business is not accepting bookings right now",
      robots: { index: false, follow: false },
    };
  }

  const isPublished = tenant.website?.publishedAt !== null && tenant.website?.publishedAt !== undefined;
  const canonicalUrl = isPublished ? getCanonicalUrl(`/${encodeURIComponent(slug)}`) : undefined;
  return {
    title: tenant.name,
    description: tenant.description ?? `Book ${tenant.name} online.`,
    robots: { index: isPublished, follow: isPublished },
    alternates: canonicalUrl ? { canonical: canonicalUrl } : undefined,
    openGraph: canonicalUrl ? { url: canonicalUrl } : undefined,
  };
}
export default async function Public({ params }: Props) {
  const t = await get((await params).slug); if (!t) notFound();
  if (t.status === "SUSPENDED") return <main className="container-narrow py-20 text-center"><h1>This business is not accepting bookings right now</h1></main>;
  const website = await db.tenantWebsite.findUnique({ where: { tenantId: t.id } });
  const parsed = website?.publishedConfig ? websiteConfigSchema.safeParse(website.publishedConfig) : null;
  if (parsed?.success) {
    return <WebsiteRenderer
      tenant={{ slug: t.slug, name: t.name, description: t.description, category: t.category, city: t.city, phone: t.phone, email: t.email, whatsapp: t.whatsapp, instagram: t.instagram, logoUrl: t.logoUrl }}
      services={t.services.map((service) => ({ id: service.id, name: service.name, description: service.description, durationMin: service.durationMin, priceKes: service.priceKes, imageUrl: service.imageUrl }))}
      config={parsed.data}
    />;
  }
  const wa = t.whatsapp ? `https://wa.me/${t.whatsapp.replace(/\D/g, "")}` : null;
  return <main><header className="public-business-hero"><div className="container-narrow">{t.logoUrl && <img src={t.logoUrl} alt={`${t.name} logo`} width={88} height={88} className="mx-auto mb-4 block rounded-xl object-cover" />}<h1>{t.name}</h1><p>{[t.category, t.city].filter(Boolean).join(" · ")}</p>
    <Link href={`/${t.slug}/book`} className="button-link public-book-button mt-6">Book appointment</Link></div></header>
    <div className="container-narrow public-business-content">{t.description && <section><h2>About</h2><p className="mt-2 whitespace-pre-line text-slate-600">{t.description}</p></section>}
      <section className="mt-8"><h2>Services</h2>{t.services.length === 0 && <p className="mt-2 text-muted">No services available yet.</p>}
        <ul className="mt-3 divide-y rounded-xl border">{t.services.filter((s) => s.active).map((s) => <li key={s.id} className="public-service-row flex items-center justify-between gap-3 p-4">{s.imageUrl && <img src={s.imageUrl} alt={s.name} width={150} height={112} className="public-service-image" />}<div className="min-w-0 flex-1"><p className="font-semibold">{s.name}</p><p className="text-sm text-muted">{s.durationMin} min{s.description ? ` · ${s.description}` : ""}</p></div>
          <div className="public-service-action flex items-center gap-3"><b>{kes(s.priceKes)}</b><Link href={`/${t.slug}/book?service=${s.id}`} className="button-link service-book-link">Book</Link></div></li>)}</ul></section>
      <section className="mt-8 flex flex-wrap gap-4 text-sm">{t.phone && <a href={`tel:${t.phone}`}>Call {t.phone}</a>}{wa && <a href={wa}>WhatsApp</a>}{t.email && <a href={`mailto:${t.email}`}>{t.email}</a>}{t.instagram && <a href={t.instagram} rel="noopener noreferrer">Instagram</a>}</section></div></main>;
}
