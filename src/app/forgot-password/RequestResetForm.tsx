"use client";

import Link from "next/link";
import { useActionState } from "react";
import { input, btn } from "@/lib/util";
import { requestPasswordReset } from "./actions";

export default function RequestResetForm() {
  const [state, action, pending] = useActionState<{ message?: string }, FormData>(requestPasswordReset, {});
  return <form action={action} className="auth-card space-y-3">
    <h1 className="text-2xl font-extrabold">Reset your password</h1>
    <p className="text-sm text-muted">Enter the email address you use for your Bookit account. We’ll send a reset link if it’s connected to a tenant.</p>
    <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} className={input} /></label>
    {state.message && <p role="status" className="text-sm text-muted">{state.message}</p>}
    <button disabled={pending} className={btn + " w-full"}>{pending ? "Sending…" : "Send reset link"}</button>
    <p className="text-center text-sm text-muted"><Link href="/login" className="font-semibold text-ink underline">Back to log in</Link></p>
  </form>;
}
