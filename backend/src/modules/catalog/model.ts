import { z } from "zod";
import type { SitterInput } from "../sitters/schema.js";

const id = z.uuid();
const centavos = z.number().int().nonnegative().safe();
const petType = z.enum(["Dog", "Cat", "Other"]);
const basis = z.enum(["pet", "hour", "visit", "night", "day", "booking"]);
const billingBasis = z.array(basis).min(1).max(2).refine((units) =>
  new Set(units).size === units.length && (units.length === 1 || units.includes("pet")),
"Use one billing dimension, or pet plus one time/visit dimension.");
const durationOption = z.object({ value: z.number().positive().finite(),
  unit: z.enum(["minute", "hour", "day", "night"]) });
const imagePath = z.string().regex(/^sitter\/[0-9a-f-]{36}\/[a-z0-9-]{10,64}\.(jpg|png|webp|heic)$/);

export const APPROVED_DOG_SIZE_BANDS = [
  { label: "Small", minKg: 0, minInclusive: false, maxKg: 10, maxInclusive: true },
  { label: "Medium", minKg: 10, minInclusive: false, maxKg: 26, maxInclusive: true },
  { label: "Large", minKg: 26, minInclusive: false, maxKg: 45, maxInclusive: true },
  { label: "XL/Giant", minKg: 45, minInclusive: false, maxKg: null, maxInclusive: false },
] as const;

export const advertisedPriceSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("fixed"), amountCentavos: centavos }),
  z.object({ method: z.literal("starting"), fromCentavos: centavos }),
  z.object({ method: z.literal("range"), minCentavos: centavos, maxCentavos: centavos })
    .refine((price) => price.minCentavos <= price.maxCentavos, "Invalid price range."),
  z.object({ method: z.literal("quotation") }),
]);

const sizeBand = z.object({
  label: z.string().trim().min(1).max(40),
  minKg: z.number().finite().nonnegative(),
  minInclusive: z.boolean(),
  maxKg: z.number().finite().positive().nullable(),
  maxInclusive: z.boolean(),
});

export const sizePolicySchema = z.object({
  id, petType, active: z.boolean(), bands: z.array(sizeBand).min(1),
}).superRefine((policy, context) => {
  const bands = policy.bands;
  if (bands[0].minKg !== 0 || bands[0].minInclusive ||
      bands.at(-1)?.maxKg !== null || bands.at(-1)?.maxInclusive ||
      new Set(bands.map((band) => band.label.toLowerCase())).size !== bands.length)
    context.addIssue({ code: "custom", message: "Size bands must cover positive weights once, with distinct labels." });
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    if (band.maxKg !== null && band.maxKg <= band.minKg)
      context.addIssue({ code: "custom", message: "Invalid size band bounds." });
    const next = bands[i + 1];
    if (next && (band.maxKg !== next.minKg || band.maxInclusive === next.minInclusive))
      context.addIssue({ code: "custom", message: "Size bands overlap or leave a gap." });
  }
});

const sizeSurcharge = z.discriminatedUnion("state", [
  z.object({ policyId: id, bandLabel: z.string().min(1), state: z.literal("unconfigured") }),
  z.object({ policyId: id, bandLabel: z.string().min(1), state: z.literal("not_applicable") }),
  z.object({ policyId: id, bandLabel: z.string().min(1), state: z.literal("configured"),
    method: z.literal("fixed_amount"), amountCentavos: centavos, billingBasis }),
]);

const additionalPetFee = z.discriminatedUnion("state", [
  z.object({ state: z.literal("unconfigured") }),
  z.object({ state: z.literal("not_applicable") }),
  z.object({ state: z.literal("configured"), method: z.literal("fixed_amount"),
    amountCentavos: centavos, billingBasis, petTypes: z.array(petType).min(1).max(3)
      .refine((types) => new Set(types).size === types.length) }),
]);

const service = z.object({
  id, name: z.string().trim().min(2).max(100), description: z.string().trim(),
  imagePaths: z.array(imagePath).max(5),
  petTypes: z.array(petType).max(3).nullable(),
  durationOptions: z.array(durationOption)
    .refine((options) => new Set(options.map((option) => `${option.value}:${option.unit}`)).size === options.length,
      "Duration options must be distinct."),
  durationPrices: z.array(z.object({ duration: durationOption, advertisedPrice: advertisedPriceSchema,
    advertisedBasis: billingBasis.nullable(), chargeBasis: billingBasis.nullable() })),
  active: z.boolean(), advertisedPrice: advertisedPriceSchema.nullable(),
  advertisedBasis: billingBasis.nullable(),
  chargeBasis: billingBasis.nullable(),
  coverageRestriction: z.string().trim().min(1).nullable(),
  sizeSurcharges: z.array(sizeSurcharge),
  additionalPetFee: additionalPetFee.optional(),
  requireNondecreasingSizeFees: z.boolean(),
});

const addOn = z.object({
  id, name: z.string().trim().min(2).max(100), description: z.string().trim(),
  kind: z.enum(["standard", "overtime"]),
  advertisedPrice: advertisedPriceSchema.nullable(), advertisedBasis: billingBasis.nullable(),
  chargeBasis: billingBasis.nullable(), serviceIds: z.array(id),
  quantityLimit: z.object({ min: z.number().int().nonnegative(),
    max: z.number().int().positive() }).refine((limit) => limit.min <= limit.max).nullable(),
  coverageRestriction: z.string().trim().min(1).nullable(), active: z.boolean(),
});

export const providerCatalogSchema = z.object({
  providerId: id, version: z.number().int().positive(), currency: z.literal("PHP"),
  source: z.enum(["mock", "authorized"]),
  sizePolicies: z.array(sizePolicySchema), services: z.array(service), addOns: z.array(addOn),
}).superRefine((catalog, context) => {
  const unique = (values: string[]) => new Set(values).size === values.length;
  if (!unique(catalog.services.map((item) => item.id)) ||
      !unique(catalog.addOns.map((item) => item.id)) ||
      !unique(catalog.sizePolicies.map((item) => item.id)) ||
      !unique(catalog.sizePolicies.map((item) => item.petType)))
    context.addIssue({ code: "custom", message: "Catalog identifiers must be unique." });
  const services = new Set(catalog.services.map((item) => item.id));
  for (const addOn of catalog.addOns) {
    if (!unique(addOn.serviceIds) || addOn.serviceIds.some((id) => !services.has(id)))
      context.addIssue({ code: "custom", message: "Add-on services must belong to this catalog." });
    if (addOn.advertisedPrice?.method === "quotation" && addOn.advertisedBasis !== null)
      context.addIssue({ code: "custom", message: "A quotation has no advertised billing basis." });
    if (addOn.active && (!addOn.serviceIds.length ||
        !addOn.advertisedPrice || (addOn.advertisedPrice.method !== "quotation" && addOn.chargeBasis === null)))
      context.addIssue({ code: "custom", message: "An active add-on needs applicable services and a charge basis." });
    if (addOn.kind === "overtime" && addOn.chargeBasis !== null &&
        !addOn.chargeBasis.includes("hour"))
      context.addIssue({ code: "custom", message: "Overtime is billed by additional hours." });
    if (addOn.kind === "overtime" && addOn.active &&
        !addOn.chargeBasis?.includes("hour"))
      context.addIssue({ code: "custom", message: "Active overtime needs an hourly charge basis." });
  }
  for (const item of catalog.services) {
    if (item.additionalPetFee?.state === "configured" &&
        item.additionalPetFee.petTypes.some((type) => !item.petTypes?.includes(type)))
      context.addIssue({ code: "custom", message: "Additional-pet fee species must be supported by the service." });
    if (new Set(item.imagePaths).size !== item.imagePaths.length)
      context.addIssue({ code: "custom", message: "Service images must be distinct." });
    const durations = new Set(item.durationOptions.map((option) => `${option.value}:${option.unit}`));
    if (new Set(item.durationPrices.map((price) => `${price.duration.value}:${price.duration.unit}`)).size !== item.durationPrices.length ||
        item.durationPrices.some((price) => !durations.has(`${price.duration.value}:${price.duration.unit}`)))
      context.addIssue({ code: "custom", message: "Duration prices must match distinct service options." });
    if (item.durationPrices.some((price) => price.advertisedPrice.method === "quotation" &&
        price.advertisedBasis !== null || item.active && price.advertisedPrice.method !== "quotation" &&
        price.chargeBasis === null))
      context.addIssue({ code: "custom", message: "Duration price billing is incomplete." });
    if (item.advertisedPrice?.method === "quotation" && item.advertisedBasis !== null)
      context.addIssue({ code: "custom", message: "A quotation has no advertised billing basis." });
    if (item.active && (!item.description || !item.advertisedPrice ||
        item.petTypes === null || !item.petTypes.length ||
        (item.advertisedPrice.method !== "quotation" && item.chargeBasis === null)))
      context.addIssue({ code: "custom", message: "An active service needs supported pet types and a charge basis when priced." });
    const seen = new Set<string>();
    const ordered = new Map<string, { position: number; amount: number }[]>();
    for (const fee of item.sizeSurcharges) {
      const policy = catalog.sizePolicies.find((entry) => entry.id === fee.policyId);
      const position = policy?.bands.findIndex((band) => band.label === fee.bandLabel) ?? -1;
      if (!policy || !policy.active || position < 0 ||
          (item.petTypes !== null && !item.petTypes.includes(policy.petType)) ||
          seen.has(`${fee.policyId}:${fee.bandLabel}`))
        context.addIssue({ code: "custom", message: "Invalid or duplicate service size fee." });
      seen.add(`${fee.policyId}:${fee.bandLabel}`);
      if (fee.state === "configured" && item.requireNondecreasingSizeFees && policy) {
        const key = `${fee.policyId}:${fee.billingBasis.join("+")}`;
        ordered.set(key, [...(ordered.get(key) ?? []), { position, amount: fee.amountCentavos }]);
      }
    }
    for (const fees of ordered.values()) {
      fees.sort((left, right) => left.position - right.position);
      if (fees.some((fee, index) => index > 0 && fee.amount < fees[index - 1].amount))
        context.addIssue({ code: "custom", message: "Larger size fee cannot decrease for comparable rules." });
    }
  }
});

export type ProviderCatalog = z.infer<typeof providerCatalogSchema>;

// Only the existing independent-sitter booking prices can use the legacy
// booking flow. A catalog advertisement must agree with that server-owned rate.
export function legacyBookableCatalogService(service: ProviderCatalog["services"][number],
  profile: SitterInput): boolean {
  const legacy = profile.listing.services.find((item) => item.name === service.name);
  return service.active && service.advertisedPrice?.method === "fixed" &&
    service.advertisedPrice.amountCentavos >= 100 &&
    service.advertisedPrice.amountCentavos % 100 === 0 &&
    legacy !== undefined && (legacy.unit === "visit" || legacy.unit === "night") &&
    service.chargeBasis?.length === 1 && service.chargeBasis[0] === legacy.unit &&
    service.advertisedBasis?.length === 1 && service.advertisedBasis[0] === legacy.unit;
}

export function providerMaySetSizePolicies(next: ProviderCatalog["sizePolicies"],
  previous: ProviderCatalog["sizePolicies"]): boolean {
  return next.every((policy) => {
    const prior = previous.find((item) => item.id === policy.id);
    if (prior) return policy.petType === prior.petType && JSON.stringify(policy.bands) === JSON.stringify(prior.bands);
    return policy.petType === "Dog" && JSON.stringify(policy.bands) === JSON.stringify(APPROVED_DOG_SIZE_BANDS);
  });
}

// This shape is reserved for future accepted booking amounts. Phase 06P.6
// stores separate rate-estimate snapshots without changing booking prices.
export const bookingPriceSnapshotSchema = z.object({
  providerId: id, catalogVersion: z.number().int().positive(), serviceId: id,
  capturedAt: z.iso.datetime(), kind: z.enum(["estimate", "accepted"]),
  currency: z.literal("PHP"), amountCentavos: centavos.nullable(),
  lineItems: z.array(z.object({ description: z.string().trim().min(1),
    amountCentavos: centavos })).nullable(),
}).refine((snapshot) => snapshot.kind !== "accepted" || snapshot.amountCentavos !== null,
  "Accepted prices require a known amount.").refine((snapshot) =>
  snapshot.amountCentavos === null || snapshot.lineItems === null ||
    snapshot.lineItems.reduce((sum, item) => sum + item.amountCentavos, 0) === snapshot.amountCentavos,
  "Snapshot line items must equal the recorded total.");
