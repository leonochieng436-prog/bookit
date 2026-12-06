import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/admin-auth";

export const metadata = { title: "Payments", robots: { index: false, follow: false } };

export default async function LegacySubscriptionsPage() {
  await requirePlatformAdmin();
  redirect("/admin/payments");
}
