import { localIsoDate, todayIso } from "@/features/availability/dates";

export function demoDate(daysFromToday: number, base = todayIso()): string {
  const [year, month, day] = base.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + daysFromToday, 12));
}

export function demoTimestamp(
  daysFromToday: number,
  hour = 12,
  base = todayIso(),
): string {
  const [year, month, day] = base.split("-").map(Number);
  return new Date(year, month - 1, day + daysFromToday, hour).toISOString();
}
