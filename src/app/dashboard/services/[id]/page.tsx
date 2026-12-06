import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireTenant } from "@/lib/auth";
import { duplicateService, toggleService } from "../actions";
import { kes } from "@/lib/util";

export default async function ServiceDetails({ params }: { params: Promise<{ id: string }> }) {
  const [{ tid, tenant, role }, { id }] = await Promise.all([requireTenant(), params]);
  const service = await db.service.findFirst({
    where: { id, tenantId: tid },
    include: { _count: { select: { bookings: true } } },
  });
  if (!service || service.archived) notFound();

  return (
    <div className="service-details-page">
      <Link href="/dashboard/services" className="service-back-link">← Back to services</Link>
      <div className="service-details-layout">
        <section className="service-details-image">
          {service.imageUrl ? <img src={service.imageUrl} alt={service.name} /> : <div><span>No image</span><strong>{service.name}</strong></div>}
        </section>
        <section className="service-details-card">
          <div className="service-details-title"><div><p>Service details</p><h1>{service.name}</h1></div><span className={service.active ? "is-active" : "is-inactive"}>{service.active ? "Active" : "Inactive"}</span></div>
          <p className="service-details-description">{service.description || "No description provided."}</p>
          <dl>
            <div><dt>Price</dt><dd>{kes(service.priceKes)}</dd></div>
            <div><dt>Duration</dt><dd>{service.durationMin} minutes</dd></div>
            <div><dt>Buffer time</dt><dd>{service.bufferMin} minutes</dd></div>
            <div><dt>Total bookings</dt><dd>{service._count.bookings}</dd></div>
            <div><dt>Created</dt><dd>{new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(service.createdAt)}</dd></div>
            <div><dt>Updated</dt><dd>{service.updatedAt.toISOString().slice(0, 10)}</dd></div>
          </dl>
          {role === "OWNER" && <div className="service-details-actions">
            <Link href="/dashboard/services">Edit service</Link>
            <form action={duplicateService}><input type="hidden" name="id" value={service.id} /><button type="submit">Duplicate</button></form>
            <form action={toggleService}><input type="hidden" name="id" value={service.id} /><button type="submit">{service.active ? "Deactivate" : "Activate"}</button></form>
            {service.active && <Link href={`/${tenant.slug}`} target="_blank">Preview public listing</Link>}
          </div>}
        </section>
      </div>
    </div>
  );
}
