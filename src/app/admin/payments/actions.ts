"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { addBillingInterval, getNextBillingPeriodStart } from "@/lib/subscription-plans";

const ReviewSchema = z.object({
  invoiceId: z.string().cuid(),
  decision: z.enum(["APPROVE", "REJECT"]),
  reviewNote: z.string().trim().max(500).optional(),
}).superRefine((value, context) => {
  if (value.decision === "REJECT" && (!value.reviewNote || value.reviewNote.length < 8)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["reviewNote"], message: "Add a reason of at least 8 characters." });
  }
});

export async function reviewSubscriptionPayment(formData: FormData) {
  const actor = await requirePlatformAdmin("SUPER_ADMIN");
  const parsed = ReviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("Choose a valid review decision and provide a reason when rejecting.");
  const reviewNote = parsed.data.reviewNote || null;

  await db.$transaction(async (tx) => {
    const invoice = await tx.subscriptionInvoice.findUnique({
      where: { id: parsed.data.invoiceId },
      include: { subscription: true },
    });
    if (!invoice) throw new Error("Subscription payment request not found.");
    if (invoice.status !== "UNDER_REVIEW") throw new Error("This subscription payment request has already been reviewed.");

    if (parsed.data.decision === "REJECT") {
      await tx.subscriptionInvoice.update({
        where: { id: invoice.id },
        data: { status: "REJECTED", reviewNote, reviewedAt: new Date(), reviewedById: actor.id },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "SUBSCRIPTION_PAYMENT_REJECTED",
          entity: "SubscriptionInvoice",
          entityId: invoice.id,
          tenantId: invoice.tenantId,
          reason: reviewNote,
          metadata: { plan: invoice.plan, interval: invoice.interval, amountKes: invoice.amountKes },
        },
      });
      return;
    }

    const now = new Date();
    const periodStart = getNextBillingPeriodStart(now, [
      invoice.periodStart,
      invoice.subscription.trialEndsAt,
      invoice.subscription.currentPeriodEnd,
    ]);
    const periodEnd = addBillingInterval(periodStart, invoice.interval);
    await tx.subscriptionInvoice.update({
      where: { id: invoice.id },
      data: {
        status: "APPROVED",
        reviewNote,
        reviewedAt: now,
        reviewedById: actor.id,
        periodStart,
        periodEnd,
      },
    });
    await tx.tenantSubscription.update({
      where: { id: invoice.subscriptionId },
      data: {
        plan: invoice.plan,
        interval: invoice.interval,
        status: "ACTIVE",
        trialEndsAt: null,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SUBSCRIPTION_PAYMENT_APPROVED",
        entity: "SubscriptionInvoice",
        entityId: invoice.id,
        tenantId: invoice.tenantId,
        reason: reviewNote,
        metadata: {
          plan: invoice.plan,
          interval: invoice.interval,
          amountKes: invoice.amountKes,
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
        },
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  revalidatePath("/admin/payments");
  revalidatePath("/admin");
  revalidatePath("/dashboard/subscription");
  revalidatePath("/dashboard");
}
