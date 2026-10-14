export function localIsoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function todayIso(): string {
  return localIsoDate(new Date());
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

export function readableDate(value: string): string {
  if (!isValidIsoDate(value)) return value;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
