export function localIsoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function todayIso(): string {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Manila",
    year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  return (
    date.getFullYear() === year &&
    date.getMonth() + 1 === month &&
    date.getDate() === day
  );
}

export function datesInRange(start: string, end: string): string[] {
  if (!isValidIsoDate(start) || !isValidIsoDate(end) || end < start) return [];
  const [year, month, day] = start.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  const dates: string[] = [];
  while (localIsoDate(date) <= end && dates.length <= 366) {
    dates.push(localIsoDate(date));
    date.setDate(date.getDate() + 1);
  }
  return dates;
}

export function datesInCalendarWeek(date: string): string[] {
  if (!isValidIsoDate(date)) return [];
  const [year, month, day] = date.split("-").map(Number);
  const selected = new Date(year, month - 1, day, 12);
  const monday = localIsoDate(new Date(year, month - 1, day - ((selected.getDay() + 6) % 7), 12));
  const sunday = localIsoDate(new Date(year, month - 1, day + (7 - selected.getDay()) % 7, 12));
  return datesInRange(monday, sunday);
}

export function datesInCalendarMonth(date: string): string[] {
  if (!isValidIsoDate(date)) return [];
  const [year, month] = date.split("-").map(Number);
  const first = localIsoDate(new Date(year, month - 1, 1, 12));
  const last = localIsoDate(new Date(year, month, 0, 12));
  return datesInRange(first, last);
}

export function readableDate(value: string): string {
  if (!isValidIsoDate(value)) return value;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
