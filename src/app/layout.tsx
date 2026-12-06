import type { Metadata } from "next";
import { Manrope, Inter } from "next/font/google";
import "./globals.css";
import "./presentation.css";
const head = Manrope({ subsets: ["latin"], variable: "--font-head", weight: ["500", "600", "700", "800"], display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const name = process.env.NEXT_PUBLIC_APP_NAME ?? "Bookit";
const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const siteUrl = configuredSiteUrl ? new URL(configuredSiteUrl) : undefined;
const productionSiteUrl = siteUrl && !["localhost", "127.0.0.1"].includes(siteUrl.hostname) ? siteUrl : undefined;
const title = `${name} | Online Appointment Booking Software`;
const description = "Bookit is online appointment booking software for service businesses. Manage services, availability, customers and bookings in one organized workspace.";
export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: title, template: `%s | ${name}` },
  description,
  alternates: productionSiteUrl ? { canonical: productionSiteUrl } : undefined,
  openGraph: {
    title,
    description,
    type: "website",
    siteName: name,
    url: productionSiteUrl,
  },
  twitter: {
    card: "summary",
    title,
    description,
  },
};
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="en" className={`${head.variable} ${sans.variable}`}><body>{children}</body></html>; }
