"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import {
  getPlanPrice,
  SUBSCRIPTION_PLAN_CODES,
  SUBSCRIPTION_PLANS,
} from "@/lib/subscription-plans";

const formatKes = (amount: number) => amount.toLocaleString("en-KE");

export default function PricingPlans() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");

  return (
    <>
      <div className="pricing-controls">
        <div className="billing-toggle" role="group" aria-label="Billing frequency">
          <button
            type="button"
            aria-pressed={billing === "monthly"}
            onClick={() => setBilling("monthly")}
          >
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={billing === "yearly"}
            onClick={() => setBilling("yearly")}
          >
            Yearly <span className="billing-savings">Save 17%</span>
          </button>
        </div>
      </div>
      <div className="plans-grid">
        {SUBSCRIPTION_PLAN_CODES.map((planCode) => {
          const plan = SUBSCRIPTION_PLANS[planCode];
          const annualSavings = plan.monthlyPrice * 12 - plan.yearlyPrice;
          const interval = billing === "monthly" ? "MONTHLY" : "YEARLY";
          const price = getPlanPrice(planCode, interval);

          return (
            <article className="plan-card" key={planCode}>
              <p className="plan-eyebrow">Bookit {plan.name}</p>
              <h3>{plan.name}</h3>
              <p className="plan-audience">{plan.audience}</p>
              <p className="plan-price" aria-live="polite">
                <span>KES</span>
                <strong>{formatKes(price)}</strong>
                <span>/ {billing === "monthly" ? "month" : "year"}</span>
              </p>
              <p className="plan-billing-note">
                {billing === "yearly"
                  ? `Save KES ${formatKes(annualSavings)} · two months free`
                  : "Billed monthly"}
              </p>
              <p className="plan-features-heading">Plan includes</p>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check size={15} aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
      <div className="pricing-payment-note">
        <p>
          <strong>Manual payment review.</strong> New accounts start with a
          14-day Starter trial. A paid plan begins after an administrator
          verifies your payment reference.
        </p>
        <div>
          <Link href="/register" className="button-link">
            Start your 14-day trial <ArrowRight size={16} />
          </Link>
          <small>No payment is collected during registration.</small>
        </div>
      </div>
    </>
  );
}
