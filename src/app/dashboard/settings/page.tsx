import { requireTenant } from "@/lib/auth";
import { db } from "@/lib/db";
import { Settings } from "lucide-react";
import AccountForm from "./AccountForm";

export default async function AccountSettings() {
  const { uid } = await requireTenant();
  const user = await db.user.findUnique({ where: { id: uid }, select: { name: true, email: true } });
  if (!user) throw new Error("Authenticated user account was not found.");
  return <div className="tenant-management-page">
    <header className="tenant-management-header"><div><p className="tenant-management-eyebrow">Personal settings</p><h1>Account settings</h1><p>Manage the account used to access your Bookit businesses.</p></div><span className="tenant-management-header-icon"><Settings size={20} /></span></header>
    <AccountForm name={user.name} email={user.email} />
  </div>;
}
