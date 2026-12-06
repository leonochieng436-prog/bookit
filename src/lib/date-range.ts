import { addDays, isDateString, todayStr, zonedTime } from "./time";

const periods = ["today", "yesterday", "7days", "30days", "month", "custom"] as const;
export type ReportPeriod = typeof periods[number];

export function resolveDateRange(periodValue: string | undefined, fromValue: string | undefined, toValue: string | undefined, timezone: string) {
  const today = todayStr(timezone);
  const period: ReportPeriod = periods.find((value) => value === periodValue) ?? "30days";
  let from = today;
  let to = today;

  if (period === "yesterday") from = to = addDays(today, -1);
  else if (period === "7days") from = addDays(today, -6);
  else if (period === "30days") from = addDays(today, -29);
  else if (period === "month") from = `${today.slice(0, 7)}-01`;
  else if (period === "custom" && fromValue && toValue && isDateString(fromValue) && isDateString(toValue) && toValue >= fromValue) {
    const span = (Date.parse(`${toValue}T00:00:00Z`) - Date.parse(`${fromValue}T00:00:00Z`)) / 86400000;
    if (span <= 365) {
      from = fromValue;
      to = toValue;
    }
  }

  return {
    period,
    from,
    to,
    start: zonedTime(from, 0, timezone),
    end: zonedTime(addDays(to, 1), 0, timezone),
  };
}
