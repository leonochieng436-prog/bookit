"use client";

import { useActionState } from "react";
import { btn, input } from "@/lib/util";
import { saveAccount } from "./actions";

export default function AccountForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState(saveAccount, {});
  return <form action={action} className="tenant-settings-form tenant-account-form">
    <section><div className="tenant-settings-section-heading"><div><p>Account profile</p><h2>Personal information</h2></div></div>
      <div className="tenant-settings-grid"><label>Name<input name="name" required minLength={2} maxLength={80} defaultValue={name} className={input} /></label><label>Email<input name="email" type="email" required defaultValue={email} className={input} /></label></div>
    </section>
    <section><div className="tenant-settings-section-heading"><div><p>Password</p><h2>Change password</h2></div></div>
      <p className="tenant-account-password-note">Leave the new password fields blank to keep your current password.</p>
      <div className="tenant-settings-grid"><label>Current password<input name="currentPassword" type="password" autoComplete="current-password" className={input} /></label><span /><label>New password<input name="newPassword" type="password" minLength={10} maxLength={100} autoComplete="new-password" className={input} /></label><label>Confirm new password<input name="confirmPassword" type="password" minLength={10} maxLength={100} autoComplete="new-password" className={input} /></label></div>
    </section>
    {state.error && <p role="alert" className="tenant-settings-message is-error">{state.error}</p>}
    {state.ok && <p role="status" className="tenant-settings-message is-success">Account settings saved.</p>}
    <div className="tenant-settings-actions"><button disabled={pending} className={btn}>{pending ? "Saving…" : "Save account"}</button></div>
  </form>;
}
