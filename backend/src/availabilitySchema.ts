import { z } from "zod";

export const careDateSchema = z.iso.date();
export const timeRangeSchema = z.object({
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  overnight: z.boolean(),
}).refine(({ start, end, overnight }) => overnight ? end <= start : end > start);

export const saveDateRangesSchema = z.object({
  dates: z.array(careDateSchema).min(1).max(366).refine((dates) => new Set(dates).size === dates.length),
  range: timeRangeSchema,
});

export const setDateClosedSchema = z.object({ closed: z.boolean().nullable() });
