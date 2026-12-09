import { z } from "zod";
import { weeklyWindowMapSchema } from "./availability-schema.js";

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === value;
});
const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
const range = z.object({
  start: clock,
  end: clock,
  overnight: z.boolean(),
}).refine((value) => value.overnight
  ? minutes(value.end) <= minutes(value.start)
  : minutes(value.end) > minutes(value.start));

const schedule = z.object({
  mode: z.enum(["none", "custom", "weekly"]),
  dates: z.array(isoDate).max(366),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7),
  weeklyTimeSlots: z.record(z.string(), z.array(clock).max(48)).optional(),
  weeklyRanges: z.record(z.string(), range).optional(),
  weeklyWindows: weeklyWindowMapSchema.optional(),
  dateRanges: z.record(z.string(), range).optional(),
}).superRefine((value, context) => {
  if (new Set(value.dates).size !== value.dates.length ||
      new Set(value.weekdays).size !== value.weekdays.length)
    context.addIssue({ code: "custom", message: "Schedule selections must be unique." });
  if (Object.keys(value.weeklyRanges ?? {}).some((day) => !/^[0-6]$/.test(day)) ||
      Object.keys(value.weeklyTimeSlots ?? {}).some((day) => !/^[0-6]$/.test(day)) ||
      Object.keys(value.dateRanges ?? {}).some((date) => !isoDate.safeParse(date).success))
    context.addIssue({ code: "custom", message: "Invalid schedule key." });
  if (value.mode === "custom" &&
      (value.dates.length === 0 || value.dates.some((date) => !value.dateRanges?.[date])))
    context.addIssue({ code: "custom", message: "Every selected date needs a time range." });
  if (value.mode === "weekly" &&
      (value.weekdays.length === 0 || value.weekdays.some((day) =>
        value.weeklyWindows?.[String(day)] !== undefined
          ? !value.weeklyWindows[String(day)].length
          : !value.weeklyRanges?.[String(day)] && !value.weeklyTimeSlots?.[String(day)]?.length)))
    context.addIssue({ code: "custom", message: "Every selected weekday needs available times." });
  if (value.mode === "weekly" && Object.entries(value.weeklyWindows ?? {}).some(
    ([day, windows]) => windows.length > 0 && !value.weekdays.includes(Number(day)),
  ))
    context.addIssue({ code: "custom", message: "Unavailable weekdays cannot have recurring windows." });
  if (value.mode === "none" && (value.dates.length || value.weekdays.length))
    context.addIssue({ code: "custom", message: "An empty daytime schedule cannot select dates." });
});

const units = {
  "Drop-in visits": "visit", "Dog walking": "walk", "Overnight care": "night",
  "Dog Walking & Outings": "pet", "Vet Runs & Grooming Companion": "visit",
  "Overnight-Pet Sitting": "night", "Stay-in Pet Sitting": "pet", "Wedding Pet Handler": "visit",
} as const;
export const sitterServiceNameSchema = z.enum(Object.keys(units) as (keyof typeof units)[]);
const dayWindow = z.object({ start: clock, end: clock })
  .refine((value) => minutes(value.end) > minutes(value.start));
export const overnightAvailabilitySchema = z.object({
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7)
    .refine((days) => new Set(days).size === days.length),
  checkIn: dayWindow,
  checkOut: dayWindow,
});
export const serviceSchedulingSchema = z.object({
  durationMinutes: z.number().int().min(1).max(1440).optional(),
  durationOptions: z.array(z.union([z.literal(720), z.literal(1440)])).min(1).max(2).optional(),
  maxConcurrentAppointments: z.number().int().positive().optional(),
  minNoticeMinutes: z.number().int().nonnegative().optional(),
  bufferMinutes: z.number().int().nonnegative().optional(),
  overnightAvailability: overnightAvailabilitySchema.optional(),
});

export type ServiceScheduling = z.infer<typeof serviceSchedulingSchema>;

const sizePricing = z.object({
  Small: z.number().int().positive().max(100000),
  Medium: z.number().int().positive().max(100000),
  Large: z.number().int().positive().max(100000),
  "XL/Giant": z.number().int().positive().max(100000),
});
const additionalPricingOptionsSchema = z.object({
  sizeRates: sizePricing,
  additionalDogRates: sizePricing.optional(),
  additionalCatRate: z.number().int().positive().max(100000).optional(),
  overtimeRates: z.array(z.object({ label: z.string().trim().min(1).max(80),
    amount: z.number().int().positive().max(100000), unit: z.enum(["minute", "hour"]) })).max(8),
});

const service = z.object({
  name: sitterServiceNameSchema,
  description: z.string().trim().max(120),
  price: z.number().int().min(1).max(100000),
  unit: z.enum(["pet", "visit", "walk", "night"]),
  scheduling: serviceSchedulingSchema.optional(),
  additionalPricing: additionalPricingOptionsSchema.optional(),
}).superRefine((value, context) => {
  if (value.unit !== units[value.name] ||
    (value.name !== "Overnight care" && value.scheduling?.overnightAvailability))
    context.addIssue({ code: "custom", message: "Invalid service configuration." });
});

const sitterAddOn = z.object({
  name: z.enum(["Medication care", "Premium add-ons", "Meet & Greet"]),
  price: z.number().int().min(1).max(100000),
  description: z.string().trim().max(120).optional(),
});

const listing = z.object({
  petTypes: z.array(z.enum(["Dogs", "Cats", "Other animals"])).min(1).max(3),
  experienceYears: z.number().int().min(0).max(50),
  experienceYearsPlus: z.boolean().optional(),
  careApproach: z.string().max(500),
  maxPets: z.number().int().min(1).max(20),
  maxPetsPlus: z.boolean().optional(),
  longStayNights: z.number().int().min(0).max(60),
  introAvailable: z.boolean(),
  addOns: z.array(sitterAddOn).max(3).optional(),
  services: z.array(service).min(1).max(5),
}).superRefine((value, context) => {
  if (new Set(value.petTypes).size !== value.petTypes.length ||
      new Set(value.services.map((item) => item.name)).size !== value.services.length ||
      new Set((value.addOns ?? []).map((item) => item.name)).size !== (value.addOns ?? []).length)
    context.addIssue({ code: "custom", message: "Listing choices must be unique." });
  if (value.experienceYearsPlus && value.experienceYears !== 5 ||
      value.maxPetsPlus && value.maxPets !== 5)
    context.addIssue({ code: "custom", message: "Invalid plus-range selection." });
  if (value.services.some((item) => item.name === "Overnight care") !== (value.longStayNights > 0))
    context.addIssue({ code: "custom", message: "Overnight care needs a stay limit." });
});

const photoPath = z.string().regex(/^sitter\/[0-9a-f-]{36}\/[a-z0-9-]{10,64}\.(jpg|png|webp|heic)$/);

export const sitterDraftSchema = z.object({
  name: z.string().trim().max(80),
  address: z.string().trim().max(200),
  description: z.string().trim().max(1000),
  contactEmail: z.union([z.literal(""), z.email()]).optional(),
  contactPhone: z.string().trim().max(30).refine((value) => !value || value.length >= 7).optional(),
  coverage: z.string().trim().max(200).optional(),
  websiteUrl: z.union([z.literal(""), z.url().startsWith("https://")]).optional(),
  facebookUrl: z.union([z.literal(""), z.url().startsWith("https://")]).optional(),
});

export const independentSitterApplicationSchema = sitterDraftSchema.extend({
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(200),
  description: z.string().trim().min(20).max(1000),
});

export const sitterPaymentInfoSchema = z.object({
  bankName: z.string().trim().max(50),
  bankAccountNumber: z.string().trim().max(50),
  bankAccountName: z.string().trim().max(100),
  gcashNumber: z.string().trim().max(30),
  gcashAccountName: z.string().trim().max(100),
  depositInstruction: z.string().trim().max(500),
  finalBalanceInstruction: z.string().trim().max(500),
});

const sitterProfileShape = {
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(200),
  description: z.string().trim().min(20).max(1000),
  contactEmail: z.email().optional(),
  contactPhone: z.string().trim().min(7).max(30).optional(),
  coverage: z.string().trim().max(200).optional(),
  photoPath: photoPath.nullish(),
  websiteUrl: z.string().trim().url().startsWith("https://").optional(),
  facebookUrl: z.string().trim().url().startsWith("https://").optional(),
  paymentInfo: sitterPaymentInfoSchema.optional(),
  schedule,
  listing,
};

const sitterProfileSchema = z.object(sitterProfileShape);

export const organizationSitterSchema = sitterProfileSchema;

export const sitterSchema = sitterProfileSchema.superRefine((value, context) => {
  if (value.schedule.mode === "none" &&
    (value.listing.services.length !== 1 ||
      value.listing.services[0].name !== "Overnight care" ||
      !value.listing.services[0].scheduling?.overnightAvailability))
    context.addIssue({ code: "custom", message: "An overnight-only profile needs overnight availability." });
});

export type SitterInput = z.infer<typeof sitterSchema>;

export function parseSitterProfile(value: unknown, providerClassification: string | null | undefined) {
  return providerClassification === "organization"
    ? organizationSitterSchema.safeParse(value)
    : sitterSchema.safeParse(value);
}
