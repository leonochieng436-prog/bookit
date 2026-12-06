import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";

export default async function WebsitePreview() {
  await requireOwner();
  redirect("/dashboard/website");
}
