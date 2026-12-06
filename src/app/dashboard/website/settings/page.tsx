import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";

export default async function WebsiteSettings() {
  await requireOwner();
  redirect("/dashboard/website");
}
