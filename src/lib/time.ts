/** Store everything in UTC; convert with the tenant's IANA timezone only for input/display. */
const parts = (ts: number, tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ts));
const offset = (ts: number, tz: string) => { const p = parts(ts, tz), g = (t: string) => Number(p.find((x) => x.type === t)!.value); return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - Math.floor(ts / 1000) * 1000; };
/** "2026-12-05" + minutes since local midnight -> UTC Date */
export const zonedTime = (dateStr: string, minute: number, tz: string) => { const guess = Date.parse(`${dateStr}T00:00:00Z`) + minute * 60000; return new Date(guess - offset(guess, tz)); };
export const todayStr = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const isDateString = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
export const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
export const fmtTime = (d: Date, tz: string) => new Intl.DateTimeFormat("en-KE", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
export const fmtDate = (d: Date, tz: string) => new Intl.DateTimeFormat("en-KE", { timeZone: tz, dateStyle: "medium" }).format(d);
export const inputDate = (d: Date, tz: string) => {
  const date = parts(+d, tz);
  const get = (type: string) => date.find((part) => part.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};
export const localClock = (date: Date, tz: string) => {
  const formatted = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).formatToParts(date);
  const value = (type: string) => formatted.find((part) => part.type === type)!.value;
  const weekdays: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { date: inputDate(date, tz), dayOfWeek: weekdays[value("weekday")], minute: Number(value("hour")) * 60 + Number(value("minute")) };
};
export const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
