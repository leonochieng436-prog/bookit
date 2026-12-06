"use client";

import Link from "next/link";
import { useActionState } from "react";
import { input, btn } from "@/lib/util";
import { resetPassword } from "./actions";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<{ error?: string; message?: string }, FormData>(resetPassword, {});
  return <form action={action} className="auth-card space-y-3">
    <h1 className="text-2xl font-extrabold">Choose a new password</h1>
    <p className="text-sm text-muted">Use at least 10 characters. This will sign out any existing sessions.</p>
    <input type="hidden" name="token" value={token} />
    <label>New password<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={100} required className={input} /></label>
    <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={10} maxLength={100} required className={input} /></label>
    {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    {state.message && <p role="status" className="text-sm text-muted">{state.message}</p>}
    {state.message
      ? <Link href="/login" className={btn + " block w-full text-center"}>Go to log in</Link>
      : <button disabled={pending} className={btn + " w-full"}>{pending ? "Updating…" : "Update password"}</button>}
  </form>;
}
