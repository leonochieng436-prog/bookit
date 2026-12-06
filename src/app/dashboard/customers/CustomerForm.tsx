"use client";

import { useActionState } from "react";
import { btn, input } from "@/lib/util";
import { saveCustomer } from "./actions";

type CustomerValues = {
  id?: string;
  name?: string;
  phone?: string;
  email?: string | null;
  notes?: string | null;
};

export default function CustomerForm({ customer }: { customer?: CustomerValues }) {
  const [state, action, pending] = useActionState(saveCustomer, {});
  return <form action={action} className="customer-form grid gap-3 rounded-xl border p-5 sm:grid-cols-2">
    {customer?.id && <input type="hidden" name="id" value={customer.id} />}
    <label>Name<input name="name" required minLength={2} maxLength={100} defaultValue={customer?.name} className={input} /></label>
    <label>Phone<input name="phone" required defaultValue={customer?.phone} placeholder="0712 345 678" className={input} /></label>
    <label>Email<input name="email" type="email" defaultValue={customer?.email ?? ""} className={input} /></label>
    <label className="sm:col-span-2">Customer notes<textarea name="notes" rows={3} maxLength={1000} defaultValue={customer?.notes ?? ""} className={input} /></label>
    {state.error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{state.error}</p>}
    {state.ok && <p role="status" className="text-sm text-green-700 sm:col-span-2">Customer saved.</p>}
    <div><button disabled={pending} className={btn}>{pending ? "Saving…" : customer ? "Save changes" : "Add customer"}</button></div>
  </form>;
}
