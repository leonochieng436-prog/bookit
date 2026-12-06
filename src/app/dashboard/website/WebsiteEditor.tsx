"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Eye, Monitor, Smartphone, Tablet } from "lucide-react";
import type { WebsiteConfig } from "@/lib/website-config";
import WebsiteRenderer from "@/components/WebsiteRenderer";
import { discardWebsiteDraft, publishWebsite, saveWebsiteDraft, uploadWebsiteImage } from "./actions";

type Service = { id: string; name: string; description: string | null; durationMin: number; priceKes: number; imageUrl: string | null };
type Tenant = { slug: string; name: string; description: string | null; category: string | null; city: string | null; phone: string | null; email: string | null; whatsapp: string | null; instagram: string | null; logoUrl: string | null };

export default function WebsiteEditor({ initial, tenant, services, publishedAt, updatedAt }: {
  initial: WebsiteConfig;
  tenant: Tenant;
  services: Service[];
  publishedAt: string | null;
  updatedAt: string;
}) {
  const [config, setConfig] = useState(initial);
  const [section, setSection] = useState<"brand" | "hero" | "about" | "services" | "cta" | "footer" | "sections">("brand");
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function update(path: string[], value: unknown) {
    setConfig((current) => {
      const next = structuredClone(current) as unknown as Record<string, unknown>;
      let cursor = next;
      for (let index = 0; index < path.length - 1; index++) cursor = cursor[path[index]] as Record<string, unknown>;
      cursor[path[path.length - 1]] = value;
      return next as WebsiteConfig;
    });
    setDirty(true);
  }

  async function save() {
    setNotice("");
    await saveWebsiteDraft(config);
    setDirty(false);
    setNotice("Draft saved.");
  }
  async function publish() {
    if (!confirm("Publish these changes to your public website?")) return;
    await saveWebsiteDraft(config);
    await publishWebsite();
    setDirty(false);
    setNotice("Website published.");
  }
  async function discard() {
    if (!confirm("Discard unsaved changes and restore the published draft?")) return;
    await discardWebsiteDraft();
    window.location.reload();
  }

  async function uploadImage(formData: FormData, field: "hero.backgroundImage" | "about.image") {
    setUploading(true);
    setNotice("");
    try {
      const stored = await uploadWebsiteImage(formData);
      const path = field.split(".");
      update(path, stored.url);
      setNotice("Image uploaded.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function textField(path: string[], label: string, value: string, multiline = false) {
    return (
      <label>{label}{multiline
        ? <textarea rows={4} value={value} onChange={(event) => update(path, event.target.value)} />
        : <input value={value} onChange={(event) => update(path, event.target.value)} />}</label>
    );
  }

  function reorder(index: number, direction: -1 | 1) {
    const sections = [...config.sections];
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    [sections[index], sections[target]] = [sections[target], sections[index]];
    update(["sections"], sections);
  }

  return (
    <div className="website-builder">
      <header className="website-builder-header">
        <div><nav><span>Dashboard</span><span>/</span><strong>Website</strong></nav><h1>Website customization</h1><p>{dirty ? "Unsaved changes" : publishedAt ? "Published and current" : "Draft not published"}</p></div>
        <div className="website-builder-actions"><button type="button" onClick={discard} disabled={!dirty}>Discard</button><button type="button" onClick={save}>Save draft</button><button type="button" className="is-primary" onClick={publish}><Check size={15} /> Publish changes</button></div>
      </header>

      {notice && <p className="website-notice" role="status">{notice}</p>}
      <div className="website-builder-meta"><span><strong>Public URL</strong><a href={`/${tenant.slug}`} target="_blank" rel="noreferrer">/{tenant.slug}</a></span><span><strong>Last saved</strong>{new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(updatedAt))}</span><span><strong>Last published</strong>{publishedAt ? new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(publishedAt)) : "Not published"}</span></div>

      <div className="website-builder-grid">
        <aside className="website-controls">
          <nav className="website-section-tabs" aria-label="Customization sections">
            {(["brand", "hero", "about", "services", "cta", "footer", "sections"] as const).map((item) => <button type="button" key={item} className={section === item ? "is-active" : ""} onClick={() => setSection(item)}>{item === "cta" ? "CTA" : item[0].toUpperCase() + item.slice(1)}</button>)}
          </nav>

          {section === "brand" && <div className="website-control-group">
            <h2>Global branding</h2>
            {([
              ["primary", "Primary color"], ["secondary", "Secondary color"], ["accent", "Accent color"], ["background", "Page background"],
              ["heading", "Heading color"], ["body", "Body text color"],
            ] as const).map(([key, label]) => <label key={key} className="website-color-field">{label}<input type="color" value={config.brand[key]} onChange={(event) => update(["brand", key], event.target.value)} /></label>)}
            <label>Heading font<select value={config.brand.headingFont} onChange={(event) => update(["brand", "headingFont"], event.target.value)}>{["Manrope", "Inter", "Poppins", "DM Sans", "Lato", "Playfair Display"].map((font) => <option key={font}>{font}</option>)}</select></label>
            <label>Body font<select value={config.brand.bodyFont} onChange={(event) => update(["brand", "bodyFont"], event.target.value)}>{["Manrope", "Inter", "Poppins", "DM Sans", "Lato", "Playfair Display"].map((font) => <option key={font}>{font}</option>)}</select></label>
            <label>Button radius<input type="range" min={0} max={30} value={config.brand.buttonRadius} onChange={(event) => update(["brand", "buttonRadius"], Number(event.target.value))} /></label>
            <label>Card radius<input type="range" min={0} max={30} value={config.brand.cardRadius} onChange={(event) => update(["brand", "cardRadius"], Number(event.target.value))} /></label>
          </div>}

          {section === "hero" && <div className="website-control-group">
            <h2>Hero section</h2>
            {textField(["hero", "headline"], "Main headline", config.hero.headline)}
            {textField(["hero", "subheadline"], "Supporting headline", config.hero.subheadline)}
            {textField(["hero", "description"], "Description", config.hero.description, true)}
            {textField(["hero", "primaryText"], "Primary button", config.hero.primaryText)}
            {textField(["hero", "secondaryText"], "Secondary button", config.hero.secondaryText)}
            <label>Layout<select value={config.hero.layout} onChange={(event) => update(["hero", "layout"], event.target.value)}><option value="split">Split screen</option><option value="center">Centered</option><option value="background">Full background</option><option value="minimal">Minimal</option></select></label>
            <label className="website-upload">Hero image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                const fd = new FormData();
                fd.set("section", "hero");
                fd.set("file", file);
                void uploadImage(fd, "hero.backgroundImage");
              }
            }} /></label>
            {config.hero.backgroundImage && <button type="button" className="website-remove" onClick={() => update(["hero", "backgroundImage"], undefined)}>Remove hero image</button>}
          </div>}

          {section === "about" && <div className="website-control-group">
            <h2>About section</h2>
            {textField(["about", "heading"], "Heading", config.about.heading)}
            {textField(["about", "subheading"], "Subheading", config.about.subheading)}
            {textField(["about", "body"], "Business introduction", config.about.body, true)}
            <label>Layout<select value={config.about.layout} onChange={(event) => update(["about", "layout"], event.target.value)}><option value="image-left">Image left</option><option value="image-right">Image right</option><option value="center">Centered</option></select></label>
            <label>Section background<input type="color" value={config.about.background} onChange={(event) => update(["about", "background"], event.target.value)} /></label>
            <label className="website-upload">About image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                const fd = new FormData();
                fd.set("section", "about");
                fd.set("file", file);
                void uploadImage(fd, "about.image");
              }
            }} /></label>
            {config.about.image && <button type="button" className="website-remove" onClick={() => update(["about", "image"], undefined)}>Remove about image</button>}
          </div>}

          {section === "services" && <div className="website-control-group">
            <h2>Services section</h2>
            {textField(["services", "heading"], "Heading", config.services.heading)}
            {textField(["services", "description"], "Description", config.services.description, true)}
            {textField(["services", "buttonText"], "Button text", config.services.buttonText)}
            <label>Layout<select value={config.services.layout} onChange={(event) => update(["services", "layout"], event.target.value)}><option value="grid">Grid</option><option value="two-column">Two column</option><option value="list">Compact list</option><option value="featured">Featured</option></select></label>
            {(["showPrice", "showDuration", "showDescription", "showImage"] as const).map((key) => <label key={key} className="website-toggle"><input type="checkbox" checked={config.services[key]} onChange={(event) => update(["services", key], event.target.checked)} /> {key.replace("show", "Show ")}</label>)}
            <fieldset className="website-service-list"><legend>Services to display</legend>{services.map((service) => <label key={service.id}><input type="checkbox" checked={config.services.selectedIds.includes(service.id)} onChange={(event) => update(["services", "selectedIds"], event.target.checked ? [...config.services.selectedIds, service.id] : config.services.selectedIds.filter((id) => id !== service.id))} /> {service.name}</label>)}</fieldset>
          </div>}

          {section === "cta" && <div className="website-control-group">
            <h2>Call to action</h2>
            {textField(["cta", "heading"], "Heading", config.cta.heading)}
            {textField(["cta", "description"], "Description", config.cta.description, true)}
            {textField(["cta", "primaryText"], "Primary button", config.cta.primaryText)}
            {textField(["cta", "secondaryText"], "Secondary button", config.cta.secondaryText)}
            <label>Layout<select value={config.cta.layout} onChange={(event) => update(["cta", "layout"], event.target.value)}><option value="center">Centered</option><option value="banner">Banner</option><option value="split">Split</option></select></label>
            <label>Background<input type="color" value={config.cta.background} onChange={(event) => update(["cta", "background"], event.target.value)} /></label>
          </div>}

          {section === "footer" && <div className="website-control-group">
            <h2>Footer</h2>
            {textField(["footer", "description"], "Business description", config.footer.description, true)}
            {textField(["footer", "copyright"], "Custom copyright", config.footer.copyright)}
            <label>Background<input type="color" value={config.footer.background} onChange={(event) => update(["footer", "background"], event.target.value)} /></label>
            <label>Text color<input type="color" value={config.footer.textColor} onChange={(event) => update(["footer", "textColor"], event.target.value)} /></label>
          </div>}

          {section === "sections" && <div className="website-control-group">
            <h2>Page sections</h2>
            {config.sections.map((item, index) => <div className="website-section-order" key={item.id}>
              <label><input type="checkbox" checked={item.visible} disabled={item.id === "footer"} onChange={(event) => update(["sections", String(index), "visible"], event.target.checked)} /> {item.id === "cta" ? "CTA" : item.id[0].toUpperCase() + item.id.slice(1)}</label>
              <div><button type="button" disabled={index === 0} onClick={() => reorder(index, -1)} aria-label="Move up"><ArrowUp size={14} /></button><button type="button" disabled={index === config.sections.length - 1 || item.id === "footer"} onClick={() => reorder(index, 1)} aria-label="Move down"><ArrowDown size={14} /></button></div>
            </div>)}
          </div>}
        </aside>

        <section className="website-preview-panel">
          <div className="website-device-toolbar"><span><Eye size={15} /> Live preview</span><div>
            <button type="button" className={device === "desktop" ? "is-active" : ""} onClick={() => setDevice("desktop")} aria-label="Desktop preview"><Monitor size={16} /></button>
            <button type="button" className={device === "tablet" ? "is-active" : ""} onClick={() => setDevice("tablet")} aria-label="Tablet preview"><Tablet size={16} /></button>
            <button type="button" className={device === "mobile" ? "is-active" : ""} onClick={() => setDevice("mobile")} aria-label="Mobile preview"><Smartphone size={16} /></button>
          </div></div>
          <div className={`website-preview-frame website-preview-${device}`}><WebsiteRenderer tenant={tenant} services={services} config={config} preview /></div>
        </section>
      </div>
      {uploading && <div className="website-uploading">Uploading image…</div>}
    </div>
  );
}
