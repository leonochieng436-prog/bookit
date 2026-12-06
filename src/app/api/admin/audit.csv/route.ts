import { NextRequest, NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { isDateString } from "@/lib/time";
import { z } from "zod";

const FilterSchema = z.object({
  q: z.string().max(100).optional(),
  tenant: z.union([z.string().cuid(), z.literal("")]).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
}).strict();

function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  await requirePlatformAdmin("SUPER_ADMIN");
  const parsed = FilterSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid audit export filters." }, { status: 400 });
  const q = (parsed.data.q ?? "").trim();
  const tenantId = parsed.data.tenant ?? "";
  const from = parsed.data.from ?? "";
  const to = parsed.data.to ?? "";
  if (from && !isDateString(from) || to && !isDateString(to)) return NextResponse.json({ error: "Invalid date filter." }, { status: 400 });
  if (from && to && to < from) return NextResponse.json({ error: "The end date must not precede the start date." }, { status: 400 });
  const createdAt = from || to ? { ...(from ? { gte: new Date(`${from}T00:00:00Z`) } : {}), ...(to ? { lt: new Date(new Date(`${to}T00:00:00Z`).getTime() + 86400000) } : {}) } : undefined;
  const logs = await db.auditLog.findMany({
    where: {
      ...(tenantId ? { tenantId } : {}),
      ...(createdAt ? { createdAt } : {}),
      ...(q ? { OR: [{ action: { contains: q, mode: "insensitive" } }, { actor: { email: { contains: q, mode: "insensitive" } } }, { tenant: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 10001,
    include: { actor: { select: { email: true } }, tenant: { select: { name: true } } },
  });
  if (logs.length > 10000) return NextResponse.json({ error: "More than 10,000 audit rows match. Narrow the filters and try again." }, { status: 413 });
  const lines = [
    ["id", "createdAt", "actorEmail", "action", "entity", "entityId", "tenant", "tenantId", "reason", "metadata", "ip"].map(csvCell).join(","),
    ...logs.map((log) => [log.id, log.createdAt.toISOString(), log.actor?.email, log.action, log.entity, log.entityId, log.tenant?.name, log.tenantId, log.reason, JSON.stringify(log.metadata ?? {}), log.ip].map(csvCell).join(",")),
  ];
  return new NextResponse(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="bookit-audit-logs.csv"',
      "Cache-Control": "no-store",
    },
  });
}
