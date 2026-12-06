"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { addBillingInterval, getNextBillingPeriodStart, getPlanPrice } from "@/lib/subscription-plans";
import { notifyAdminsOfSubscriptionRequest } from "@/lib/platform-alerts";

const RequestSchema = z.object({
  plan: z.enum(["STARTER", "PROFESSIONAL", "BUSINESS"]),
  interval: z.enum(["MONTHLY", "YEARLY"]),
  paymentReference: z.string().trim().min(4).max(120).regex(/^[A-Za-z0-9][A-Za-z0-9 ./_-]*$/),
});

export async function submitSubscriptionPaymentReference(
  _: { error?: string; ok?: boolean },
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  const { uid, tid } = await requireOwner();
  const parsed = RequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Choose a plan and enter a valid payment reference." };
  const paymentReference = parsed.data.paymentReference.toUpperCase();
  const now = new Date();
  let alertDetails: { invoiceId: string; businessName: string };

  try {
    alertDetails = await db.$transaction(async (tx) => {
      const subscription = await tx.tenantSubscription.findUnique({
        where: { tenantId: tid },
        select: { id: true, trialEndsAt: true, currentPeriodEnd: true },
      });
      if (!subscription) throw new Error("SUBSCRIPTION_NOT_FOUND");
      const pendingInvoice = await tx.subscriptionInvoice.findFirst({
        where: { subscriptionId: subscription.id, status: "UNDER_REVIEW" },
        select: { id: true },
      });
      if (pendingInvoice) throw new Error("PAYMENT_REVIEW_PENDING");

      const periodStart = getNextBillingPeriodStart(now, [
        subscription.trialEndsAt,
        subscription.currentPeriodEnd,
      ]);
      const periodEnd = addBillingInterval(periodStart, parsed.data.interval);
      const amountKes = getPlanPrice(parsed.data.plan, parsed.data.interval);
      const invoice = await tx.subscriptionInvoice.create({
        data: {
          tenantId: tid,
          subscriptionId: subscription.id,
          plan: parsed.data.plan,
          interval: parsed.data.interval,
          amountKes,
          paymentReference,
          periodStart,
          periodEnd,
        },
        select: { id: true, tenant: { select: { name: true } } },
      });
      await tx.auditLog.create({
        data: {
          actorId: uid,
          action: "SUBSCRIPTION_PAYMENT_REFERENCE_SUBMITTED",
          entity: "SubscriptionInvoice",
          entityId: invoice.id,
          tenantId: tid,
          metadata: {
            plan: parsed.data.plan,
            interval: parsed.data.interval,
            amountKes,
          },
        },
      });
      return { invoiceId: invoice.id, businessName: invoice.tenant.name };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "That payment reference has already been submitted." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { error: "A billing request changed while you were submitting. Refresh and try again." };
    }
    if (error instanceof Error && error.message === "PAYMENT_REVIEW_PENDING") {
      return { error: "A payment reference is already under review for this business." };
    }
    if (error instanceof Error && error.message === "SUBSCRIPTION_NOT_FOUND") {
      return { error: "No subscription record exists for this business. Contact Bookit support." };
    }
    throw error;
  }

  try {
    await notifyAdminsOfSubscriptionRequest({
      tenantId: tid,
      businessName: alertDetails.businessName,
      plan: parsed.data.plan,
      interval: parsed.data.interval,
      amountKes: getPlanPrice(parsed.data.plan, parsed.data.interval),
      paymentReference,
    });
  } catch (error) {
    console.error("Could not send the platform subscription alert", {
      tenantId: tid,
      invoiceId: alertDetails.invoiceId,
      error,
    });
  }

  revalidatePath("/dashboard/subscription");
  revalidatePath("/dashboard");
  revalidatePath("/admin/payments");
  return { ok: true };
}
