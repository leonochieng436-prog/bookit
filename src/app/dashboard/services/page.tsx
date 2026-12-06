import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import ServiceManager from "./ServiceManager";

export default async function Services({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; sort?: string }> }) {
  const { tid, role } = await requireTenant();
  const params = await searchParams;
  const query = params.q?.trim().slice(0, 100) ?? "";
  const active = params.status === "active" ? true : params.status === "inactive" ? false : undefined;
  const sort = ["oldest", "price-low", "price-high", "bookings"].includes(params.sort ?? "") ? params.sort! : "newest";
  const where = {
    tenantId: tid,
    archived: false,
    ...(active === undefined ? {} : { active }),
    ...(query ? { OR: [{ name: { contains: query, mode: "insensitive" as const } }, { description: { contains: query, mode: "insensitive" as const } }] } : {}),
  };
  const orderBy = sort === "oldest" ? { createdAt: "asc" as const } :
    sort === "price-low" ? { priceKes: "asc" as const } :
    sort === "price-high" ? { priceKes: "desc" as const } :
    sort === "bookings" ? { bookings: { _count: "desc" as const } } :
    { createdAt: "desc" as const };
  const [services, total, activeCount, inactiveCount, allForStats] = await Promise.all([
    db.service.findMany({ where, include: { _count: { select: { bookings: true } } }, orderBy }),
    db.service.count({ where }),
    db.service.count({ where: { tenantId: tid, archived: false, active: true } }),
    db.service.count({ where: { tenantId: tid, archived: false, active: false } }),
    db.service.findMany({ where: { tenantId: tid, archived: false }, include: { _count: { select: { bookings: true } } }, orderBy: { name: "asc" } }),
  ]);
  const mostBooked = allForStats.sort((a, b) => b._count.bookings - a._count.bookings)[0];
  return <ServiceManager
    role={role}
    total={total}
    activeCount={activeCount}
    inactiveCount={inactiveCount}
    mostBooked={mostBooked && mostBooked._count.bookings > 0 ? mostBooked.name : "No bookings"}
    query={query}
    status={params.status === "active" || params.status === "inactive" ? params.status : ""}
    sort={sort}
    services={services.map((service) => ({
      id: service.id,
      name: service.name,
      description: service.description,
      durationMin: service.durationMin,
      bufferMin: service.bufferMin,
      priceKes: service.priceKes,
      active: service.active,
      archived: service.archived,
      imageUrl: service.imageUrl,
      createdAt: service.createdAt.toISOString(),
      updatedAt: service.updatedAt.toISOString(),
      bookingCount: service._count.bookings,
    }))}
  />;
}
