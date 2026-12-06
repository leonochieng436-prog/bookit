import type { Metadata } from "next";
import RequestResetForm from "./RequestResetForm";

export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ForgotPasswordPage() {
  return <main className="auth-page container-main"><RequestResetForm /></main>;
}
