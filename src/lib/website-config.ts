import { z } from "zod";

export const sectionIds = ["hero", "about", "services", "cta", "footer"] as const;

export const websiteConfigSchema = z.object({
  brand: z.object({
    primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    secondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    background: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    heading: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    body: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    headingFont: z.enum(["Manrope", "Inter", "Poppins", "DM Sans", "Lato", "Playfair Display"]),
    bodyFont: z.enum(["Manrope", "Inter", "Poppins", "DM Sans", "Lato", "Playfair Display"]),
    buttonRadius: z.number().int().min(0).max(30),
    cardRadius: z.number().int().min(0).max(30),
  }),
  sections: z.array(z.object({
    id: z.enum(sectionIds),
    visible: z.boolean(),
  })).min(5).max(5),
  hero: z.object({
    headline: z.string().max(120),
    subheadline: z.string().max(180),
    description: z.string().max(500),
    primaryText: z.string().max(40),
    secondaryText: z.string().max(40),
    layout: z.enum(["split", "center", "background", "minimal"]),
    backgroundImage: z.string().max(2000).optional(),
  }),
  about: z.object({
    heading: z.string().max(100),
    subheading: z.string().max(180),
    body: z.string().max(1000),
    layout: z.enum(["image-left", "image-right", "center"]),
    background: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    image: z.string().max(2000).optional(),
  }),
  services: z.object({
    heading: z.string().max(100),
    description: z.string().max(300),
    layout: z.enum(["grid", "two-column", "list", "featured"]),
    selectedIds: z.array(z.string().max(80)).max(100),
    showPrice: z.boolean(),
    showDuration: z.boolean(),
    showDescription: z.boolean(),
    showImage: z.boolean(),
    buttonText: z.string().max(40),
  }),
  cta: z.object({
    heading: z.string().max(120),
    description: z.string().max(300),
    primaryText: z.string().max(40),
    secondaryText: z.string().max(40),
    layout: z.enum(["center", "banner", "split"]),
    background: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  }),
  footer: z.object({
    description: z.string().max(300),
    copyright: z.string().max(180),
    background: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    textColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  }),
});

export type WebsiteConfig = z.infer<typeof websiteConfigSchema>;

export const defaultWebsiteConfig = (tenant: { name: string; description?: string | null }): WebsiteConfig => ({
  brand: {
    primary: "#8b9a7a",
    secondary: "#edf0e9",
    accent: "#d8dfcb",
    background: "#ffffff",
    heading: "#20241e",
    body: "#666b61",
    headingFont: "Manrope",
    bodyFont: "Inter",
    buttonRadius: 8,
    cardRadius: 12,
  },
  sections: sectionIds.map((id) => ({ id, visible: true })),
  hero: {
    headline: `Welcome to ${tenant.name}`,
    subheadline: "Professional care, made easy",
    description: tenant.description || "Book an appointment and let us take care of the rest.",
    primaryText: "Book an appointment",
    secondaryText: "Explore services",
    layout: "split",
  },
  about: {
    heading: "About us",
    subheading: "",
    body: tenant.description || "Discover the people and values behind our business.",
    layout: "image-right",
    background: "#f7f8f4",
  },
  services: {
    heading: "Our services",
    description: "Choose the service that fits your needs.",
    layout: "grid",
    selectedIds: [],
    showPrice: true,
    showDuration: true,
    showDescription: true,
    showImage: true,
    buttonText: "Book now",
  },
  cta: {
    heading: "Ready to book your next appointment?",
    description: "Choose your preferred service and schedule your visit with ease.",
    primaryText: "Book an appointment",
    secondaryText: "",
    layout: "center",
    background: "#20241e",
  },
  footer: {
    description: tenant.description || tenant.name,
    copyright: "",
    background: "#20241e",
    textColor: "#ffffff",
  },
});
