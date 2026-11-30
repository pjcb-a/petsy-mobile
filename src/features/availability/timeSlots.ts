import { readableDate } from "./dates";

export function isValidTimeSlot(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export type TimeRange = { start: string; end: string; overnight: boolean };

export function minuteOf(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function isValidTimeRange(value: unknown): value is TimeRange {
  if (!value || typeof value !== "object") return false;
  const range = value as Record<string, unknown>;
  if (
    typeof range.start !== "string" ||
    typeof range.end !== "string" ||
    !isValidTimeSlot(range.start) ||
    !isValidTimeSlot(range.end) ||
    typeof range.overnight !== "boolean"
  )
    return false;
  return range.overnight
    ? minuteOf(range.end) <= minuteOf(range.start)
    : minuteOf(range.end) > minuteOf(range.start);
}

export function isValidTimeWindows(windows: TimeRange[]): boolean {
  if (windows.length > 48) return false;
  let previousEnd = -1;
  for (const window of windows) {
    if (!isValidTimeRange(window)) return false;
    const start = minuteOf(window.start);
    const end = minuteOf(window.end) + (window.overnight ? 1440 : 0);
    if (start < previousEnd) return false;
    previousEnd = end;
  }
  return true;
}

export function rangesFromSlots(slots: string[]): TimeRange[] {
  const sorted = [...new Set(slots.filter(isValidTimeSlot))].sort(
    (a, b) => minuteOf(a) - minuteOf(b),
  );
  const ranges: TimeRange[] = [];
  for (const start of sorted) {
    const minute = minuteOf(start);
    const previous = ranges[ranges.length - 1];
    if (previous && !previous.overnight && minuteOf(previous.end) === minute) {
      previous.end =
        minute + 60 >= 1440
          ? "00:00"
          : `${String(Math.floor((minute + 60) / 60)).padStart(2, "0")}:${String((minute + 60) % 60).padStart(2, "0")}`;
      previous.overnight = minute + 60 >= 1440;
    } else {
      const end = (minute + 60) % 1440;
      ranges.push({
        start,
        end: `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`,
        overnight: minute + 60 >= 1440,
      });
    }
  }
  return ranges;
}

export function formatClock(time: string): string {
  return isValidTimeSlot(time) ? timeLabel(minuteOf(time)) : time;
}

export function formatTimeRange(range: TimeRange): string {
  return `${formatClock(range.start)}–${formatClock(range.end)}${range.overnight ? " (next day)" : ""}`;
}

export function formatDatedTimeRange(date: string, range: TimeRange): string {
  if (!range.overnight)
    return `${readableDate(date)} · ${formatTimeRange(range)}`;
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(year, month - 1, day + 1, 12);
  const nextDate = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
  return `${readableDate(date)} ${formatClock(range.start)} → ${readableDate(nextDate)} ${formatClock(range.end)}`;
}

export function fitsRange(
  range: TimeRange,
  start: string,
  durationMinutes: number,
): boolean {
  if (!isValidTimeRange(range) || !isValidTimeSlot(start)) return false;
  const startMinute = minuteOf(start);
  const endMinute = minuteOf(range.end) + (range.overnight ? 1440 : 0);
  return (
    startMinute >= minuteOf(range.start) &&
    startMinute + durationMinutes <= endMinute
  );
}

export function startsWithinRanges(
  ranges: TimeRange[],
  durationMinutes = 60,
): string[] {
  const starts = new Set<string>();
  for (const range of ranges.filter(isValidTimeRange)) {
    const first = minuteOf(range.start);
    const last =
      minuteOf(range.end) + (range.overnight ? 1440 : 0) - durationMinutes;
    for (let minute = first; minute <= last; minute += 30) {
      if (minute >= 1440) break;
      starts.add(
        `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`,
      );
    }
  }
  return [...starts].sort();
}

function timeLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

export function formatTimeSlot(start: string, durationMinutes = 60): string {
  if (!isValidTimeSlot(start)) return start;
  const [hour, minute] = start.split(":").map(Number);
  const startMinutes = hour * 60 + minute;
  const endMinutes = startMinutes + durationMinutes;
  return `${timeLabel(startMinutes)}–${timeLabel(endMinutes)}${endMinutes >= 1440 ? " (next day)" : ""}`;
}
