import { z } from "zod";
export const input = "form-control mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm";
export const btn = "button-primary rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-ink hover:brightness-95 disabled:opacity-60";
export const kes = (n: number) => "KSh " + n.toLocaleString("en-KE");
export const RESERVED = ["dashboard", "login", "register", "api", "admin", "book", "pricing", "features", "settings", "_next", "logout"];
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "business";
export const phone = z.string().trim().transform((v) => v.replace(/[\s-]/g, "")).refine((v) => /^(\+\d{9,14}|0[17]\d{8})$/.test(v), "Enter a valid phone number, e.g. 0712 345 678").transform((v) => (v.startsWith("0") ? "+254" + v.slice(1) : v));
