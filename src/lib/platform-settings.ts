import { db } from "@/lib/db";
import { MPESA_TILL_NUMBER } from "@/lib/subscription-plans";

export const DEFAULT_PLATFORM_SETTINGS = {
  platformName: "Bookit",
  supportEmail: "",
  manualPaymentInstructions: `Pay using M-Pesa Buy Goods and Services to Till Number ${MPESA_TILL_NUMBER}. Enter the amount for your selected plan and billing period, then submit the M-Pesa transaction code below for manual verification.`,
  defaultTimezone: "Africa/Nairobi",
  defaultSlotInterval: 30,
  defaultBusinessHours: [
    { dayOfWeek: 1, startMinute: 480, endMinute: 1080 },
    { dayOfWeek: 2, startMinute: 480, endMinute: 1080 },
    { dayOfWeek: 3, startMinute: 480, endMinute: 1080 },
    { dayOfWeek: 4, startMinute: 480, endMinute: 1080 },
    { dayOfWeek: 5, startMinute: 480, endMinute: 1080 },
    { dayOfWeek: 6, startMinute: 540, endMinute: 900 },
  ],
  registrationOpen: true,
  maintenanceMode: false,
  maintenanceMessage: "Bookit is undergoing scheduled maintenance.",
};

export type PlatformSettings = typeof DEFAULT_PLATFORM_SETTINGS;

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const rows = await db.platformSetting.findMany();
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const read = <K extends keyof PlatformSettings>(key: K): PlatformSettings[K] => {
    const value = stored.get(key);
    return value === undefined ? DEFAULT_PLATFORM_SETTINGS[key] : value as PlatformSettings[K];
  };
  return {
    platformName: read("platformName"),
    supportEmail: read("supportEmail"),
    manualPaymentInstructions: read("manualPaymentInstructions"),
    defaultTimezone: read("defaultTimezone"),
    defaultSlotInterval: read("defaultSlotInterval"),
    defaultBusinessHours: read("defaultBusinessHours"),
    registrationOpen: read("registrationOpen"),
    maintenanceMode: read("maintenanceMode"),
    maintenanceMessage: read("maintenanceMessage"),
  };
}
