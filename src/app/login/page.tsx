"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import TenantAuthLayout from "@/components/TenantAuthLayout";
import PasswordInput from "@/components/PasswordInput";
import { login } from "./actions";

export default function Login() {
  const [state, action, pending] = useActionState(login, {} as { error?: string });

  return (
    <TenantAuthLayout
      titleId="tenant-auth-title"
      formEyebrow="BUSINESS WORKSPACE"
      storyEyebrow="YOUR BUSINESS, IN SYNC"
      storyTitle="Make time for"
      storyHighlight="what matters."
      storyDescription="Keep your appointments, customers and day-to-day operations together in one calm workspace."
    >
      <h1 id="tenant-auth-title">Welcome back</h1>
      <p className="tenant-auth-intro">
        Sign in to manage your bookings and keep business moving.
      </p>

      <form action={action} className="tenant-auth-form" aria-busy={pending}>
        <label className="tenant-auth-field" htmlFor="tenant-auth-email">
          <span>Email address</span>
          <input
            id="tenant-auth-email"
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
            className="tenant-auth-input"
            placeholder="you@business.com"
          />
        </label>

        <div className="tenant-auth-password-group">
          <div className="tenant-auth-password-heading">
            <label htmlFor="tenant-auth-password">Password</label>
            <Link href="/forgot-password">Forgot password?</Link>
          </div>
          <PasswordInput
            id="tenant-auth-password"
            name="password"
            autoComplete="current-password"
            required
            className="tenant-auth-input"
            placeholder="Enter your password"
          />
        </div>

        {state.error && (
          <p role="alert" className="tenant-auth-error">
            {state.error}
          </p>
        )}

        <button type="submit" disabled={pending} className="tenant-auth-submit">
          <span>{pending ? "Signing in…" : "Sign in to your workspace"}</span>
          {!pending && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>

      <p className="tenant-auth-register">
        New to Bookit?{" "}
        <Link href="/register">Create a booking page <ArrowRight size={15} aria-hidden="true" /></Link>
      </p>

      <p className="tenant-auth-security">
        <ShieldCheck size={16} aria-hidden="true" />
        Your account is protected with secure sign-in.
      </p>
    </TenantAuthLayout>
  );
}
