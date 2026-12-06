"use client";

import { useActionState } from "react";
import { submitSubscriptionPaymentReference } from "./actions";
import { SUBSCRIPTION_PLAN_CODES, SUBSCRIPTION_PLANS } from "@/lib/subscription-plans";

export default function SubscriptionRequestForm({
  currentPlan,
  currentInterval,
  pendingReview,
}: {
  currentPlan: (typeof SUBSCRIPTION_PLAN_CODES)[number] | null;
  currentInterval: "MONTHLY" | "YEARLY" | null;
  pendingReview: boolean;
}) {
  const [state, action, pending] = useActionState(submitSubscriptionPaymentReference, {});

  if (pendingReview) {
    return <p className="subscription-pending-note" role="status">
      A payment reference is already under review. You can submit another request after it has been approved or declined.
    </p>;
  }

  return (
    <form action={action} className="subscription-request-form">
      <label>
        Plan
        <select name="plan" defaultValue={currentPlan ?? "STARTER"} required>
          {SUBSCRIPTION_PLAN_CODES.map((plan) => (
            <option value={plan} key={plan}>{SUBSCRIPTION_PLANS[plan].name}</option>
          ))}
        </select>
      </label>
      <label>
        Billing period
        <select name="interval" defaultValue={currentInterval ?? "MONTHLY"} required>
          <option value="MONTHLY">Monthly</option>
          <option value="YEARLY">Annual</option>
        </select>
      </label>
      <label className="subscription-reference-field">
        Payment reference
        <input
          name="paymentReference"
          required
          minLength={4}
          maxLength={120}
          autoComplete="off"
          placeholder="For example, your M-Pesa transaction code"
        />
        <small>Only submit after you have paid. A SUPER_ADMIN will verify the reference manually.</small>
      </label>
      {state.error && <p role="alert" className="subscription-form-error">{state.error}</p>}
      {state.ok && <p role="status" className="subscription-form-success">Your payment reference is waiting for review.</p>}
      <button type="submit" disabled={pending} className="admin-primary-button">
        {pending ? "Submitting reference…" : "Submit for review"}
      </button>
    </form>
  );
}
