import { z } from "zod";

export const careDateSchema = z.iso.date();
export const timeRangeSchema = z.object({
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  overnight: z.boolean(),
}).refine(({ start, end, overnight }) => overnight ? end <= start : end > start);

const minuteOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

export const timeWindowsSchema = z.array(timeRangeSchema).max(48).superRefine((windows, context) => {
  let previousEnd = -1;
  windows.forEach((window, index) => {
    const start = minuteOf(window.start);
    const end = minuteOf(window.end) + (window.overnight ? 1440 : 0);
    if (start < previousEnd)
      context.addIssue({ code: "custom", message: "Availability windows must be ordered and must not overlap.", path: [index] });
    previousEnd = end;
  });
});

export const weeklyWindowMapSchema = z.record(z.string().regex(/^[0-6]$/), timeWindowsSchema);
export const datedWindowMapSchema = z.record(careDateSchema, timeWindowsSchema);

export const saveDateRangesSchema = z.object({
  dates: z.array(careDateSchema).min(1).max(366).refine((dates) => new Set(dates).size === dates.length),
  range: timeRangeSchema,
});

export const setDateClosedSchema = z.object({ closed: z.boolean().nullable() });
export const saveDateOverrideSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("weekly") }).strict(),
  z.object({ mode: z.literal("closed") }).strict(),
  z.object({ mode: z.literal("custom"), windows: timeWindowsSchema.refine((windows) => windows.length > 0) }).strict(),
]);
