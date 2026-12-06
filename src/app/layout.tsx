import type { Metadata } from "next";
import { Manrope, Inter } from "next/font/google";
import "./globals.css";
import "./presentation.css";
import { getConfiguredSiteUrl } from "@/lib/seo";
const head = Manrope({ subsets: ["latin"], variable: "--font-head", weight: ["500", "600", "700", "800"], display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const name = process.env.NEXT_PUBLIC_APP_NAME ?? "Bookit";
const siteUrl = getConfiguredSiteUrl();
const title = `${name} | Online Appointment Booking Software`;
const description = "Bookit is online appointment booking software for service businesses. Manage services, availability, customers and bookings in one organized workspace.";
export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: title, template: `%s | ${name}` },
  description,
  robots: { index: true, follow: true },
  openGraph: {
    title,
    description,
    type: "website",
    siteName: name,
  },
  twitter: {
    card: "summary",
    title,
    description,
  },
};
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="en" className={`${head.variable} ${sans.variable}`}><body>{children}</body></html>; }
