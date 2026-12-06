"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Clock3, Copy, ImagePlus, MoreHorizontal, Plus, Search, Scissors, Users } from "lucide-react";
import { archiveService, duplicateService, saveService, toggleService } from "./actions";

type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  bufferMin: number;
  priceKes: number;
  active: boolean;
  archived: boolean;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  bookingCount: number;
};

type Props = {
  role: "OWNER" | "STAFF";
  services: ServiceRow[];
  total: number;
  activeCount: number;
  inactiveCount: number;
  mostBooked: string;
  query: string;
  status: string;
  sort: string;
};

const money = (value: number) => `KSh ${value.toLocaleString("en-KE")}`;

function ServiceForm({ service, onClose }: { service?: ServiceRow; onClose: () => void }) {
  const [preview, setPreview] = useState(service?.imageUrl ?? "");
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError] = useState("");

  async function submit(formData: FormData) {
    setError("");
    try {
      await saveService(formData);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this service.");
    }
  }

  return (
    <form action={submit} className="service-editor-form">
      {service && <input type="hidden" name="id" value={service.id} />}
      <input type="hidden" name="removeImage" value={removeImage ? "true" : "false"} />
      <section>
        <h3>Service information</h3>
        <label>Name<input name="name" required minLength={2} maxLength={80} defaultValue={service?.name ?? ""} placeholder="e.g. Premium haircut" /></label>
        <label>Description<textarea name="description" rows={3} maxLength={500} defaultValue={service?.description ?? ""} placeholder="Describe what is included" /></label>
        <div className="service-upload">
          {preview && !removeImage ? (
            <img src={preview} alt="Service preview" />
          ) : (
            <div className="service-upload-placeholder"><ImagePlus size={28} /><strong>No service image</strong><span>JPEG, PNG or WebP · 5MB max</span></div>
          )}
          <div className="service-upload-controls">
            <label className="service-upload-button">Choose image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.size > 5 * 1024 * 1024) {
                setError("Image must be 5MB or smaller.");
                event.target.value = "";
                return;
              }
              setRemoveImage(false);
              setPreview(URL.createObjectURL(file));
              setError("");
            }} /></label>
            {(preview || service?.imageUrl) && <button type="button" className="service-remove-image" onClick={() => { setPreview(""); setRemoveImage(true); }}>Remove image</button>}
          </div>
        </div>
      </section>
      <section>
        <h3>Pricing and scheduling</h3>
        <div className="service-editor-grid">
          <label>Price<select name="priceCurrency" disabled><option>KES</option></select></label>
          <label>Amount<input name="priceKes" type="number" min={0} max={10000000} required defaultValue={service?.priceKes ?? 0} /></label>
          <label>Duration<select name="durationMin" defaultValue={String(service?.durationMin ?? 30)}>{[15,30,45,60,90,120].map((value) => <option key={value} value={value}>{value === 60 ? "1 hour" : value === 90 ? "1 hour 30 minutes" : value === 120 ? "2 hours" : `${value} minutes`}</option>)}</select></label>
          <label>Buffer time<select name="bufferMin" defaultValue={String(service?.bufferMin ?? 0)}>{[0,5,10,15,30].map((value) => <option key={value} value={value}>{value === 0 ? "No buffer" : `${value} minutes`}</option>)}</select></label>
        </div>
      </section>
      <section>
        <h3>Visibility</h3>
        <label className="service-status-choice"><input type="radio" name="active" value="true" defaultChecked={service ? service.active : true} /> Active and available for booking</label>
        <label className="service-status-choice"><input type="radio" name="active" value="false" defaultChecked={service ? !service.active : false} /> Inactive and hidden from public bookings</label>
      </section>
      {error && <p role="alert" className="service-form-error">{error}</p>}
      <div className="service-editor-actions"><button type="button" onClick={onClose}>Cancel</button><button type="submit">{service ? "Save changes" : "Create service"}</button></div>
    </form>
  );
}

export default function ServiceManager(props: Props) {
  const [editor, setEditor] = useState<ServiceRow | "new" | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  function openEditor(service?: ServiceRow) {
    setEditor(service ?? "new");
    dialogRef.current?.showModal();
  }
  function closeEditor() {
    dialogRef.current?.close();
    setEditor(null);
  }

  return (
    <div className="service-manager">
      <header className="service-page-header">
        <div><nav className="service-breadcrumb"><span>Dashboard</span><span>/</span><strong>Services</strong></nav><h1>Services</h1><p>Manage your offerings, set prices and showcase the services customers can book.</p></div>
        {props.role === "OWNER" && <button type="button" className="service-add-button" onClick={() => openEditor()}><Plus size={17} /> Add service</button>}
      </header>

      <div className="service-stats">
        <article><span>Total services</span><strong>{props.total}</strong></article>
        <article><span>Active services</span><strong>{props.activeCount}</strong></article>
        <article><span>Inactive services</span><strong>{props.inactiveCount}</strong></article>
        <article><span>Most booked</span><strong className="service-stat-name">{props.mostBooked}</strong></article>
      </div>

      <form method="get" className="service-toolbar">
        <label className="service-search"><Search size={16} /><input name="q" defaultValue={props.query} placeholder="Search services" /></label>
        <label><span>Status</span><select name="status" defaultValue={props.status}><option value="">All services</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        <label><span>Sort</span><select name="sort" defaultValue={props.sort}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="bookings">Most booked</option></select></label>
        <button type="submit">Apply</button>
        <Link href="/dashboard/services">Clear</Link>
      </form>

      {props.services.length === 0 ? (
        <div className="service-empty"><div><Scissors size={28} /></div><h2>{props.query || props.status ? "No services match" : "No services added yet."}</h2><p>{props.query || props.status ? "Try changing or clearing the current filters." : "Create your first service to start accepting appointments through your Bookit booking page."}</p>{props.role === "OWNER" && <button type="button" onClick={() => openEditor()}><Plus size={16} /> Add your first service</button>}</div>
      ) : (
        <div className="service-grid">
          {props.services.map((service) => (
            <article className="service-card" key={service.id}>
              <Link href={`/dashboard/services/${service.id}`} className="service-card-image">
                {service.imageUrl ? <img src={service.imageUrl} alt={service.name} /> : <div className="service-card-placeholder"><Scissors size={28} /><span>{service.name}</span></div>}
                <span className={`service-availability ${service.active ? "is-active" : "is-inactive"}`}>{service.active ? "Active" : "Inactive"}</span>
              </Link>
              <div className="service-card-body">
                <div className="service-card-heading"><Link href={`/dashboard/services/${service.id}`}><h2>{service.name}</h2></Link><details className="service-actions"><summary aria-label={`Actions for ${service.name}`}><MoreHorizontal size={18} /></summary><div>
                  <Link href={`/dashboard/services/${service.id}`}>View details</Link>
                  {props.role === "OWNER" && <button type="button" onClick={() => openEditor(service)}>Edit service</button>}
                  {props.role === "OWNER" && <form action={duplicateService}><input type="hidden" name="id" value={service.id} /><button type="submit"><Copy size={14} /> Duplicate</button></form>}
                  {props.role === "OWNER" && <form action={toggleService}><input type="hidden" name="id" value={service.id} /><button type="submit">{service.active ? "Deactivate" : "Activate"}</button></form>}
                  {props.role === "OWNER" && <form action={archiveService} onSubmit={(event) => { if (!confirm(`Archive ${service.name}?`)) event.preventDefault(); }}><input type="hidden" name="id" value={service.id} /><button type="submit" className="service-danger">Archive / delete</button></form>}
                </div></details></div>
                {service.description && <p className="service-card-description">{service.description}</p>}
                <div className="service-card-meta"><span><strong>{money(service.priceKes)}</strong></span><span><Clock3 size={13} /> {service.durationMin} min</span><span><Users size={13} /> {service.bookingCount} bookings</span></div>
                <p className="service-card-footer">Buffer {service.bufferMin} min · Updated {new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric" }).format(new Date(service.updatedAt))}</p>
              </div>
            </article>
          ))}
        </div>
      )}

      <dialog ref={dialogRef} className="service-editor-dialog" onClose={() => setEditor(null)}>
        <div className="service-editor-heading"><div><p>Service catalogue</p><h2>{editor && editor !== "new" ? "Edit service" : "Add a service"}</h2></div><button type="button" onClick={closeEditor} aria-label="Close">×</button></div>
        {editor && <ServiceForm service={editor === "new" ? undefined : editor} onClose={closeEditor} />}
      </dialog>
    </div>
  );
}
