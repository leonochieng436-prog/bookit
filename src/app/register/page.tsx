"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import TenantAuthLayout from "@/components/TenantAuthLayout";
import PasswordInput from "@/components/PasswordInput";
import { register } from "./actions";

export default function Register() {
  const [state, action, pending] = useActionState(
    register,
    {} as { error?: string },
  );
  return (
    <TenantAuthLayout
      titleId="tenant-auth-register-title"
      formEyebrow="CREATE YOUR BOOKING PAGE"
      storyEyebrow="YOUR BUSINESS, IN SYNC"
      storyTitle="Make time for"
      storyHighlight="what matters."
      storyDescription="Set up your business workspace, organize your schedule and make it easier for customers to book with you."
    >
      <h1 id="tenant-auth-register-title">Start with the basics</h1>
      <p className="tenant-auth-intro">
        Create your account first. You can add services and availability next.
      </p>

      <form action={action} className="tenant-auth-form" aria-busy={pending}>
        <label className="tenant-auth-field" htmlFor="tenant-auth-name">
          <span>Your name</span>
          <input
            id="tenant-auth-name"
            name="name"
            type="text"
            autoComplete="name"
            minLength={2}
            maxLength={80}
            required
            className="tenant-auth-input"
            placeholder="e.g. Alex Mwangi"
          />
        </label>

        <label className="tenant-auth-field" htmlFor="tenant-auth-business">
          <span>Business name</span>
          <input
            id="tenant-auth-business"
            name="business"
            type="text"
            autoComplete="organization"
            minLength={2}
            maxLength={80}
            required
            className="tenant-auth-input"
            placeholder="e.g. Bloom Studio"
          />
        </label>

        <label className="tenant-auth-field" htmlFor="tenant-auth-email">
          <span>Email address</span>
          <input
            id="tenant-auth-email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            maxLength={254}
            required
            className="tenant-auth-input"
            placeholder="you@business.com"
          />
        </label>

        <div className="tenant-auth-field">
          <label htmlFor="tenant-auth-password">
            Password <small className="tenant-auth-field-note">10+ characters</small>
          </label>
          <PasswordInput
            id="tenant-auth-password"
            name="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={100}
            required
            className="tenant-auth-input"
            placeholder="Create a password"
          />
        </div>

        {state.error && (
          <p role="alert" className="tenant-auth-error">
            {state.error}
          </p>
        )}

        <button type="submit" disabled={pending} className="tenant-auth-submit">
          <span>{pending ? "Creating your workspace…" : "Create my booking page"}</span>
          {!pending && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>

      <p className="tenant-auth-register">
        Already have an account?{" "}
        <Link href="/login">Log in <ArrowRight size={15} aria-hidden="true" /></Link>
      </p>

      <p className="tenant-auth-security">
        <ShieldCheck size={16} aria-hidden="true" />
        Your account is protected with secure sign-in.
      </p>
    </TenantAuthLayout>
  );
}
