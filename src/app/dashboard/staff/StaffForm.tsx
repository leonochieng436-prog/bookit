"use client";

import { useActionState } from "react";
import { btn, input } from "@/lib/util";
import { addStaff } from "./actions";

export default function StaffForm() {
  const [state, action, pending] = useActionState(addStaff, {});
  return <form action={action} className="tenant-staff-form">
    <label>Existing Bookit account email<input name="email" type="email" required className={input} placeholder="staff@example.com" /></label>
    <div><button disabled={pending} className={btn}>{pending ? "Adding…" : "Add staff member"}</button></div>
    {state.error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{state.error}</p>}
    {state.ok && <p role="status" className="text-sm text-green-700 sm:col-span-2">Staff member added.</p>}
  </form>;
}
