import type { Schedule } from "@/features/profiles/ProfileStore";

import { isValidTimeSlot, isValidTimeWindows, rangesFromSlots, type TimeRange } from "./timeSlots";

export const weeklyDays = [
  { number: 1, name: "Monday" },
  { number: 2, name: "Tuesday" },
  { number: 3, name: "Wednesday" },
  { number: 4, name: "Thursday" },
  { number: 5, name: "Friday" },
  { number: 6, name: "Saturday" },
  { number: 0, name: "Sunday" },
];

export function weeklyWindowsForDay(schedule: Schedule, day: number): TimeRange[] {
  const key = String(day);
  const windows = schedule.weeklyWindows?.[key];
  if (windows) return windows;
  const range = schedule.weeklyRanges?.[key];
  if (range) return [range];
  return rangesFromSlots(schedule.weeklyTimeSlots?.[key] ?? []);
}

export function hasValidWeeklySchedule(schedule: Schedule): boolean {
  return schedule.weekdays.length > 0 &&
    new Set(schedule.weekdays).size === schedule.weekdays.length &&
    Object.entries(schedule.weeklyWindows ?? {}).every(
      ([day, windows]) => windows.length === 0 || schedule.weekdays.includes(Number(day)),
    ) &&
    schedule.weekdays.every((day) => {
      const key = String(day);
      const windows = schedule.weeklyWindows?.[key];
      if (windows) return windows.length > 0 && isValidTimeWindows(windows);
      const range = schedule.weeklyRanges?.[key];
      if (range) return isValidTimeWindows([range]);
      const slots = schedule.weeklyTimeSlots?.[key] ?? [];
      return slots.length > 0 && slots.every(isValidTimeSlot);
    });
}
