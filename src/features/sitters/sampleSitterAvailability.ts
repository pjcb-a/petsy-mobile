import type { TimeRange } from "@/features/availability/timeSlots";

// Weekly examples back the sample sitter listings until an actual schedule is saved.
// Date-specific sitter changes in AvailabilityStore take precedence over these ranges.
const weekly: Record<string, { days: number[]; range: TimeRange }> = {
  "mika-reyes": {
    days: [1, 2, 3, 4, 5, 6],
    range: { start: "09:00", end: "17:00", overnight: false },
  },
  "paolo-santos": {
    days: [1, 2, 3, 4, 5, 6],
    range: { start: "07:00", end: "15:00", overnight: false },
  },
  "bea-cruz": {
    days: [0, 2, 3, 4, 5, 6],
    range: { start: "10:00", end: "18:00", overnight: false },
  },
  "carla-lim": {
    days: [1, 2, 3, 4, 5],
    range: { start: "08:30", end: "16:30", overnight: false },
  },
  "lia-ramos": {
    days: [0, 1, 3, 4, 5],
    range: { start: "11:00", end: "17:00", overnight: false },
  },
  "joel-del-rosario": {
    days: [1, 2, 3, 4, 5, 6],
    range: { start: "06:30", end: "12:30", overnight: false },
  },
  "hazel-ong": {
    days: [0, 1, 2, 3, 4, 5, 6],
    range: { start: "19:00", end: "07:00", overnight: true },
  },
  "rafael-abad": {
    days: [2, 3, 4, 5, 6],
    range: { start: "08:00", end: "14:00", overnight: false },
  },
  "trisha-mercado": {
    days: [0, 1, 2, 3, 4, 5, 6],
    range: { start: "18:00", end: "08:00", overnight: true },
  },
  "enzo-navarro": {
    days: [0, 2, 4, 6],
    range: { start: "09:30", end: "15:30", overnight: false },
  },
  "camille-tan": {
    days: [1, 2, 3, 4, 5],
    range: { start: "09:00", end: "18:00", overnight: false },
  },
  "omar-velasco": {
    days: [0, 1, 2, 3, 4, 5, 6],
    range: { start: "20:00", end: "08:00", overnight: true },
  },
};

export function sampleSitterRanges(
  sitterId: string,
  date: string,
): TimeRange[] {
  const schedule = weekly[sitterId];
  if (!schedule) return [];
  const [year, month, day] = date.split("-").map(Number);
  return schedule.days.includes(new Date(year, month - 1, day, 12).getDay())
    ? [schedule.range]
    : [];
}
