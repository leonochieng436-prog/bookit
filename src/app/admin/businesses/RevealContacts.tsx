"use client";

import { useActionState } from "react";
import { revealTenantContacts } from "../actions";

type Contact = { booking: string; customer: string; phone: string; email: string | null };

export default function RevealContacts({ tenantId }: { tenantId: string }) {
  const [state, action, pending] = useActionState(revealTenantContacts, {} as { contacts?: Contact[]; error?: string });
  return <section className="admin-panel admin-contact-panel">
    <h2 className="text-lg font-bold">Customer privacy</h2>
    <p className="mt-1 text-sm">Contact details are hidden by default. SUPER_ADMIN access and an audit reason are required to reveal the latest 100 bookings.</p>
    <form action={action} className="mt-3 flex flex-wrap items-end gap-3">
      <input type="hidden" name="tenantId" value={tenantId} />
      <label className="min-w-60 flex-1 text-sm font-semibold">Reason for access<textarea name="reason" required minLength={8} maxLength={500} className="mt-1 min-h-20 w-full rounded-lg border p-2" /></label>
      <button disabled={pending} className="min-h-10 rounded-lg bg-ink px-4 font-bold text-white disabled:opacity-50">{pending ? "Recording access…" : "Reveal customer contacts"}</button>
    </form>
    {state.error && <p role="alert" className="mt-2 text-sm text-red-700">{state.error}</p>}
    {state.contacts && <div className="mt-4 max-h-80 overflow-auto rounded-lg border bg-white"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-slate-100"><tr><th className="p-2">Booking</th><th className="p-2">Customer</th><th className="p-2">Phone</th><th className="p-2">Email</th></tr></thead><tbody>{state.contacts.map((contact: Contact) => <tr key={contact.booking} className="border-t"><td className="p-2">{contact.booking}</td><td className="p-2">{contact.customer}</td><td className="p-2">{contact.phone}</td><td className="p-2">{contact.email ?? "—"}</td></tr>)}</tbody></table>{state.contacts.length === 0 && <p className="p-4 text-sm">No bookings for this business.</p>}</div>}
  </section>;
}
