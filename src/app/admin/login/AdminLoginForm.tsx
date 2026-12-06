"use client";

import { useActionState } from "react";
import { adminLogin } from "./actions";
import { ArrowRight, KeyRound } from "lucide-react";
import PasswordInput from "@/components/PasswordInput";

export default function AdminLoginForm() {
  const [state, action, pending] = useActionState(adminLogin, { error: "" });
  return <form action={action} className="admin-login-card">
    <div className="admin-login-card-icon"><KeyRound size={20} /></div>
    <span className="admin-eyebrow">Platform admin</span><h1>Admin sign in</h1><p className="admin-login-card-copy">Sign in with your platform administrator account.</p>
    <label>Email address<input name="email" type="email" autoComplete="username" required maxLength={254} placeholder="you@company.com" /></label>
    <div className="admin-login-password">
      <label htmlFor="admin-login-password">Password</label>
      <PasswordInput id="admin-login-password" name="password" autoComplete="current-password" required placeholder="Enter your password" />
    </div>
    {state.error && <p role="alert" className="admin-login-error">{state.error}</p>}
    <button disabled={pending} className="admin-login-submit">{pending ? "Signing in…" : <>Sign in to Bookit admin <ArrowRight size={17} /></>}</button>
    <p className="admin-login-help">Need access? Contact your platform administrator.</p>
  </form>;
}
