export function isValidTimeSlot(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

// Availability has stored start times since v1. Each new choice represents one hour.
export const TIME_SLOT_STARTS = Array.from({ length: 24 }, (_, hour) =>
  `${String(hour).padStart(2, "0")}:00`,
);

function timeLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

export function formatTimeSlot(start: string): string {
  if (!isValidTimeSlot(start)) return start;
  const [hour, minute] = start.split(":").map(Number);
  const startMinutes = hour * 60 + minute;
  const endMinutes = startMinutes + 60;
  return `${timeLabel(startMinutes)}–${timeLabel(endMinutes)}${endMinutes >= 1440 ? " (next day)" : ""}`;
}
