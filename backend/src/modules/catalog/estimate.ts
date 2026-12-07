import { z } from "zod";

import type { ProviderCatalog } from "./model.js";

const id = z.uuid();
const duration = z.object({ value: z.number().positive().finite().max(10000),
  unit: z.enum(["minute", "hour", "day", "night"]) });
export const estimateRequestSchema = z.object({
  providerId: id, serviceId: id,
  petIds: z.array(id).min(1).max(20).refine((items) => new Set(items).size === items.length),
  dates: z.array(z.iso.date()).min(1).max(60).refine((items) =>
    new Set(items).size === items.length && items.every((date) => date >=
      new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" }))),
  duration: duration.nullable(),
  visitsPerDate: z.number().int().positive().max(20).nullable(),
  addOns: z.array(z.object({ id, quantity: z.number().int().positive().max(100),
    petIds: z.array(id).max(20).refine((items) => new Set(items).size === items.length).nullable(),
    billableMinutes: z.number().int().positive().max(100000).nullable() })).max(20)
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length),
}).strict();

export type EstimateRequest = z.infer<typeof estimateRequestSchema>;
export type EstimatePet = { id: string; petType: string; weightKg: number | null; sizeCategory?: string | null };
type Basis = NonNullable<ProviderCatalog["services"][number]["chargeBasis"]>;
type Status = "estimate" | "quotation_required" | "incomplete_configuration" | "invalid_booking";
type Line = { kind: "base" | "duration" | "size" | "add_on"; id: string;
  label: string; petId: string | null; rateCentavos: number; basis: Basis;
  quantityNumerator: number; quantityDenominator: number; amountCentavos: number };
type PetSnapshot = EstimatePet & { classification: string | null; sizeSurchargeCentavos: number | null };
export type EstimateResult = {
  status: Status; reason: string | null;
  snapshot: { providerId: string; serviceId: string; catalogVersion: number; currency: "PHP";
    capturedAt: string; dates: string[]; duration: EstimateRequest["duration"];
    visitsPerDate: number | null; pets: PetSnapshot[]; lines: Line[];
    totalCentavos: number | null; indicativeRate: ProviderCatalog["services"][number]["advertisedPrice"] };
};

function minutes(value: EstimateRequest["duration"]): number | null {
  if (!value) return null;
  const result = value.unit === "minute" ? value.value : value.unit === "hour" ? value.value * 60 : null;
  return result !== null && Number.isSafeInteger(result) ? result : null;
}

function factor(basis: Basis, request: EstimateRequest, petCount: number,
  extraMinutes: number | null = null): { numerator: number; denominator: number } | null {
  let numerator = 1;
  let denominator = 1;
  for (const unit of basis) {
    if (unit === "pet") numerator *= petCount;
    else if (unit === "booking") continue;
    else if (unit === "visit") {
      if (request.visitsPerDate === null) return null;
      numerator *= request.visitsPerDate * request.dates.length;
    } else if (unit === "day" || unit === "night") numerator *= request.dates.length;
    else if (unit === "hour") {
      const billable = extraMinutes ?? minutes(request.duration);
      if (billable === null) return null;
      numerator *= billable * (extraMinutes === null ? request.dates.length : 1);
      denominator *= 60;
    }
  }
  return Number.isSafeInteger(numerator) && Number.isSafeInteger(denominator)
    ? { numerator, denominator } : null;
}

function line(kind: Line["kind"], id: string, label: string, petId: string | null, rate: number,
  basis: Basis, quantity: { numerator: number; denominator: number }): Line | null {
  const numerator = BigInt(rate) * BigInt(quantity.numerator);
  const denominator = BigInt(quantity.denominator);
  if (numerator % denominator !== 0n || numerator / denominator > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return { kind, id, label, petId, rateCentavos: rate, basis: [...basis],
    quantityNumerator: quantity.numerator, quantityDenominator: quantity.denominator,
    amountCentavos: Number(numerator / denominator) };
}

export function estimateCatalogPrice(catalog: ProviderCatalog, request: EstimateRequest,
  pets: EstimatePet[], providerEligible: boolean, capturedAt = new Date().toISOString()): EstimateResult {
  const snapshot: EstimateResult["snapshot"] = {
    providerId: request.providerId, serviceId: request.serviceId,
    catalogVersion: catalog.version, currency: "PHP", capturedAt,
    dates: [...request.dates], duration: request.duration ? { ...request.duration } : null,
    visitsPerDate: request.visitsPerDate,
    pets: pets.map((pet) => ({ id: pet.id, petType: pet.petType,
      weightKg: pet.weightKg, sizeCategory: pet.sizeCategory ?? null,
      classification: null, sizeSurchargeCentavos: null })),
    lines: [], totalCentavos: null, indicativeRate: null,
  };
  const fail = (status: Status, reason: string): EstimateResult => {
    snapshot.lines = [];
    snapshot.totalCentavos = null;
    snapshot.pets.forEach((pet) => { pet.sizeSurchargeCentavos = null; });
    return { status, reason, snapshot };
  };
  if (!providerEligible || catalog.providerId !== request.providerId || catalog.source !== "authorized")
    return fail("invalid_booking", "This provider is not available for estimates.");
  const service = catalog.services.find((item) => item.id === request.serviceId);
  if (!service || !service.active) return fail("invalid_booking", "This service is not active.");
  if (pets.length !== request.petIds.length || new Set(pets.map((pet) => pet.id)).size !== pets.length ||
      pets.some((pet) => !request.petIds.includes(pet.id) || !service.petTypes?.includes(pet.petType as "Dog" | "Cat" | "Other")))
    return fail("invalid_booking", "Choose your own pets of a supported type.");
  if (service.durationOptions.length && (!request.duration || !service.durationOptions.some((option) =>
    option.value === request.duration?.value && option.unit === request.duration.unit)))
    return fail("invalid_booking", "Choose an offered service duration.");
  if (!service.durationOptions.length && request.duration && !service.chargeBasis?.includes("hour"))
    return fail("invalid_booking", "This service has no duration option.");
  if (service.coverageRestriction)
    return fail("quotation_required", "Service coverage must be confirmed by the provider.");

  const selectedDurationPrice = request.duration && service.durationPrices.find((price) =>
    price.duration.value === request.duration?.value && price.duration.unit === request.duration.unit);
  if (service.durationPrices.length && !selectedDurationPrice)
    return fail("incomplete_configuration", "This duration has no configured price.");
  const price = selectedDurationPrice?.advertisedPrice ?? service.advertisedPrice;
  const chargeBasis = selectedDurationPrice?.chargeBasis ?? service.chargeBasis;
  const advertisedBasis = selectedDurationPrice?.advertisedBasis ?? service.advertisedBasis;
  snapshot.indicativeRate = price;
  if (!price) return fail("incomplete_configuration", "The service rate is unresolved.");
  if (price.method !== "fixed")
    return fail("quotation_required", "The advertised rate is not an exact fixed charge.");
  if (!chargeBasis || JSON.stringify(chargeBasis) !== JSON.stringify(advertisedBasis))
    return fail("incomplete_configuration", "The service billing unit is unresolved or contradictory.");
  if (pets.length > 1 && service.additionalPetFee?.state !== "not_applicable")
    return fail("incomplete_configuration", "Additional-pet pricing needs an approved calculation rule or an explicit not-applicable policy.");
  if (!chargeBasis.includes("visit") && request.visitsPerDate !== null)
    return fail("invalid_booking", "Visit quantity does not apply to this service.");
  const baseFactor = factor(chargeBasis, request, pets.length);
  if (!baseFactor) return fail("invalid_booking", "Provide explicit billable duration or visit quantity.");
  const base = line(selectedDurationPrice ? "duration" : "base", service.id, service.name, null,
    price.amountCentavos, chargeBasis, baseFactor);
  if (!base) return fail("incomplete_configuration", "The configured rate produces a fractional centavo or exceeds safe limits.");
  snapshot.lines.push(base);

  for (const pet of snapshot.pets) {
    const policy = catalog.sizePolicies.find((item) => item.active && item.petType === pet.petType);
    if (!policy) continue;
    const fees = service.sizeSurcharges.filter((fee) => fee.policyId === policy.id);
    if (fees.length !== policy.bands.length || fees.some((fee) => fee.state === "unconfigured"))
      return fail("incomplete_configuration", `Size pricing for ${pet.petType} is not fully configured.`);
    let band = pet.sizeCategory
      ? policy.bands.find((item) => item.label === pet.sizeCategory)
      : undefined;
    if (pet.sizeCategory && !band)
      return fail("incomplete_configuration", `Size pricing for ${pet.petType} does not match the selected category.`);
    if (!pet.sizeCategory && pet.weightKg === null) {
      if (fees.every((fee) => fee.state === "not_applicable")) continue;
      return fail("invalid_booking", `Choose a size category for ${pet.petType} before estimating.`);
    }
    if (!pet.sizeCategory && (!Number.isFinite(pet.weightKg) || pet.weightKg! <= 0))
      return fail("invalid_booking", "Pet weight must be a positive measured kilogram value.");
    band ??= policy.bands.find((item) =>
      (pet.weightKg! > item.minKg || item.minInclusive && pet.weightKg === item.minKg) &&
      (item.maxKg === null || pet.weightKg! < item.maxKg || item.maxInclusive && pet.weightKg === item.maxKg));
    if (!band) return fail("incomplete_configuration", "The provider size rule has a gap.");
    pet.classification = band.label;
    const fee = fees.find((item) => item.bandLabel === band.label);
    if (!fee || fee.state === "unconfigured") return fail("incomplete_configuration", "Size fee is missing.");
    if (fee.state === "not_applicable") { pet.sizeSurchargeCentavos = 0; continue; }
    if (pets.length > 1 && !fee.billingBasis.includes("pet"))
      return fail("incomplete_configuration", "Size fee stacking across pets is unresolved.");
    const quantity = factor(fee.billingBasis, request, 1);
    if (!quantity) return fail("invalid_booking", "Size fee requires explicit billable quantity.");
    const charge = line("size", service.id, `${band.label} size fee`, pet.id,
      fee.amountCentavos, fee.billingBasis, quantity);
    if (!charge) return fail("incomplete_configuration", "Size fee cannot be represented in whole centavos.");
    pet.sizeSurchargeCentavos = charge.amountCentavos;
    snapshot.lines.push(charge);
  }

  for (const selected of request.addOns) {
    const addOn = catalog.addOns.find((item) => item.id === selected.id);
    if (!addOn || !addOn.active || !addOn.serviceIds.includes(service.id))
      return fail("invalid_booking", "An add-on is unavailable for this service.");
    if (addOn.quantityLimit ? selected.quantity < addOn.quantityLimit.min ||
        selected.quantity > addOn.quantityLimit.max : selected.quantity !== 1)
      return fail("invalid_booking", "Add-on quantity is outside its configured limit.");
    if (addOn.kind === "overtime" && selected.billableMinutes === null)
      return fail("invalid_booking", "Overtime requires explicitly requested extra minutes.");
    if (addOn.kind !== "overtime" && selected.billableMinutes !== null &&
        !addOn.chargeBasis?.includes("hour"))
      return fail("invalid_booking", "Extra minutes do not apply to this add-on.");
    if (addOn.coverageRestriction)
      return fail("quotation_required", "Add-on geographic eligibility must be confirmed.");
    if (!addOn.advertisedPrice) return fail("incomplete_configuration", "Add-on rate is unresolved.");
    if (addOn.advertisedPrice.method !== "fixed")
      return fail("quotation_required", "An add-on needs a provider quotation.");
    if (!addOn.chargeBasis || JSON.stringify(addOn.chargeBasis) !== JSON.stringify(addOn.advertisedBasis))
      return fail("incomplete_configuration", "Add-on billing unit is unresolved or contradictory.");
    const selectedPets = selected.petIds === null ? pets : pets.filter((pet) => selected.petIds?.includes(pet.id));
    if (selected.petIds && selectedPets.length !== selected.petIds.length)
      return fail("invalid_booking", "Add-on pets must belong to this request.");
    if (addOn.chargeBasis.includes("pet") && (selected.petIds === null || !selectedPets.length))
      return fail("invalid_booking", "Choose the pets receiving this add-on.");
    if (addOn.chargeBasis.includes("hour") && selected.billableMinutes === null)
      return fail("invalid_booking", "Choose the add-on's billable minutes explicitly.");
    const quantity = factor(addOn.chargeBasis, request, selectedPets.length, selected.billableMinutes);
    if (!quantity || !Number.isSafeInteger(quantity.numerator * selected.quantity))
      return fail("invalid_booking", "Add-on quantity cannot be calculated safely.");
    const charge = line("add_on", addOn.id, addOn.name, null, addOn.advertisedPrice.amountCentavos,
      addOn.chargeBasis, { numerator: quantity.numerator * selected.quantity,
        denominator: quantity.denominator });
    if (!charge) return fail("incomplete_configuration", "Add-on rate produces a fractional centavo or exceeds safe limits.");
    snapshot.lines.push(charge);
  }
  const total = snapshot.lines.reduce((sum, item) => sum + BigInt(item.amountCentavos), 0n);
  if (total > BigInt(Number.MAX_SAFE_INTEGER))
    return fail("incomplete_configuration", "The estimate exceeds safe monetary limits.");
  snapshot.totalCentavos = Number(total);
  return { status: "estimate", reason: null, snapshot };
}
