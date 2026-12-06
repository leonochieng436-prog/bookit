import Link from "next/link";
import type { WebsiteConfig } from "@/lib/website-config";
import { kes } from "@/lib/util";

type Service = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceKes: number;
  imageUrl: string | null;
};

type Tenant = {
  slug: string;
  name: string;
  description: string | null;
  category: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  instagram: string | null;
  logoUrl: string | null;
};

export default function WebsiteRenderer({ tenant, services, config, preview = false }: {
  tenant: Tenant;
  services: Service[];
  config: WebsiteConfig;
  preview?: boolean;
}) {
  const selected = new Set(config.services.selectedIds);
  const visibleServices = selected.size
    ? services.filter((service) => selected.has(service.id))
    : services;
  const sectionMap: Record<string, React.ReactNode> = {
    hero: (
      <section key="hero" className={`tenant-hero tenant-hero-${config.hero.layout}`} style={{
        background: config.hero.backgroundImage ? `linear-gradient(rgb(32 36 30 / 42%), rgb(32 36 30 / 42%)), url("${config.hero.backgroundImage}") center/cover no-repeat` : config.brand.secondary,
        color: config.brand.heading,
      }}>
        <div className="tenant-section-inner tenant-hero-inner">
          <div className="tenant-hero-copy">
            {tenant.logoUrl && <img src={tenant.logoUrl} alt={`${tenant.name} logo`} className="tenant-logo" />}
            <p className="tenant-eyebrow">{[tenant.category, tenant.city].filter(Boolean).join(" · ")}</p>
            <h1>{config.hero.headline}</h1>
            {config.hero.subheadline && <h2>{config.hero.subheadline}</h2>}
            <p>{config.hero.description}</p>
            <div className="tenant-actions">
              <Link href={preview ? "#services" : `/${tenant.slug}/book`} style={{ background: config.brand.primary, borderRadius: config.brand.buttonRadius }}>{config.hero.primaryText}</Link>
              {config.hero.secondaryText && <Link href="#services" style={{ borderColor: config.brand.primary, color: config.brand.primary, borderRadius: config.brand.buttonRadius }}>{config.hero.secondaryText}</Link>}
            </div>
          </div>
        </div>
      </section>
    ),
    about: (
      <section key="about" id="about" className={`tenant-about tenant-about-${config.about.layout}`} style={{ background: config.about.background }}>
        <div className="tenant-section-inner tenant-about-inner">
          {config.about.image && <img src={config.about.image} alt={tenant.name} className="tenant-about-image" />}
          <div>
            {config.about.subheading && <p className="tenant-eyebrow">{config.about.subheading}</p>}
            <h2>{config.about.heading}</h2>
            <p>{config.about.body}</p>
          </div>
        </div>
      </section>
    ),
    services: (
      <section key="services" id="services" className="tenant-services">
        <div className="tenant-section-inner tenant-services-inner">
          <div className="tenant-section-heading"><p className="tenant-eyebrow">Appointments</p><h2>{config.services.heading}</h2><p>{config.services.description}</p></div>
          {visibleServices.length === 0 ? <p className="tenant-empty">No services are available yet.</p> : (
            <div className={`tenant-service-grid tenant-service-grid-${config.services.layout}`} style={{ borderRadius: config.brand.cardRadius }}>
              {visibleServices.map((service) => (
                <article key={service.id} style={{ borderRadius: config.brand.cardRadius }}>
                  {config.services.showImage && service.imageUrl && <img src={service.imageUrl} alt={service.name} />}
                  <div>
                    <h3>{service.name}</h3>
                    {config.services.showDescription && service.description && <p>{service.description}</p>}
                    <div className="tenant-service-meta">
                      {config.services.showPrice && <strong>{kes(service.priceKes)}</strong>}
                      {config.services.showDuration && <span>{service.durationMin} min</span>}
                    </div>
                    <Link href={preview ? "#" : `/${tenant.slug}/book?service=${service.id}`} style={{ background: config.brand.primary, borderRadius: config.brand.buttonRadius }}>{config.services.buttonText}</Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    ),
    cta: (
      <section key="cta" className={`tenant-cta tenant-cta-${config.cta.layout}`} style={{ background: config.cta.background }}>
        <div className="tenant-section-inner tenant-cta-inner">
          <div><h2>{config.cta.heading}</h2><p>{config.cta.description}</p></div>
          <div className="tenant-actions">
            <Link href={preview ? "#" : `/${tenant.slug}/book`} style={{ background: config.brand.primary, borderRadius: config.brand.buttonRadius }}>{config.cta.primaryText}</Link>
            {config.cta.secondaryText && <Link href="#services" style={{ borderRadius: config.brand.buttonRadius }}>{config.cta.secondaryText}</Link>}
          </div>
        </div>
      </section>
    ),
    footer: (
      <footer key="footer" className="tenant-footer" style={{ background: config.footer.background, color: config.footer.textColor }}>
        <div className="tenant-section-inner tenant-footer-inner">
          <div><strong>{tenant.name}</strong><p>{config.footer.description}</p></div>
          <nav><a href="#about">About</a><a href="#services">Services</a><Link href={preview ? "#" : `/${tenant.slug}/book`}>Book appointment</Link></nav>
          <div className="tenant-footer-contact">{tenant.phone && <a href={`tel:${tenant.phone}`}>{tenant.phone}</a>}{tenant.email && <a href={`mailto:${tenant.email}`}>{tenant.email}</a>}{tenant.instagram && <a href={tenant.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>}</div>
          <small>{config.footer.copyright || `© ${new Date().getFullYear()} ${tenant.name}. All rights reserved.`}</small>
        </div>
      </footer>
    ),
  };

  return (
    <main className="tenant-public-page" style={{
      "--tenant-primary": config.brand.primary,
      "--tenant-secondary": config.brand.secondary,
      "--tenant-background": config.brand.background,
      "--tenant-heading": config.brand.heading,
      "--tenant-body": config.brand.body,
      "--tenant-heading-font": `"${config.brand.headingFont}", sans-serif`,
      "--tenant-body-font": `"${config.brand.bodyFont}", sans-serif`,
    } as React.CSSProperties}>
      {config.sections.filter((section) => section.visible).map((section) => sectionMap[section.id])}
    </main>
  );
}
