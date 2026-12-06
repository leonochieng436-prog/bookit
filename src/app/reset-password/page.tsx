import type { Metadata } from "next";
import Link from "next/link";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const search = await searchParams;
  const token = typeof search.token === "string" && /^[a-f0-9]{64}$/.test(search.token) ? search.token : "";
  return <main className="auth-page container-main">
    {token
      ? <ResetPasswordForm token={token} />
      : <section className="auth-card space-y-3"><h1 className="text-2xl font-extrabold">Reset link not valid</h1><p className="text-sm text-muted">This link is missing or not valid. Request a new one to continue.</p><Link href="/forgot-password" className="font-semibold text-ink underline">Request a reset link</Link></section>}
  </main>;
}
