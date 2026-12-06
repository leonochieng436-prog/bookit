import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";

export const metadata = { title: "Account suspended", robots: { index: false, follow: false } };

export default async function SuspendedPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const membership = await db.tenantMember.findUnique({
    where: { tenantId_userId: { tenantId: session.tid, userId: session.uid } },
    include: {
      tenant: { select: { status: true, suspendReason: true } },
      user: { select: { sessionVersion: true } },
    },
  });
  if (!membership) redirect("/login");
  if (membership.user.sessionVersion !== session.sv) redirect("/login");
  if (membership.tenant.status !== "SUSPENDED") redirect("/dashboard");
  return <main className="mx-auto max-w-xl p-8 pt-20"><h1 className="text-3xl font-bold">Your account is suspended</h1><p className="mt-4">This business account cannot access its dashboard or accept bookings while suspended.</p>{membership.tenant.suspendReason && <p className="mt-4 rounded-lg bg-amber-50 p-4"><strong>Reason:</strong> {membership.tenant.suspendReason}</p>}</main>;
}
