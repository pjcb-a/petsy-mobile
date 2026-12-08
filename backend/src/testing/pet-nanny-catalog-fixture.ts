import { APPROVED_DOG_SIZE_BANDS, type ProviderCatalog } from "../modules/catalog/model.js";
import { v2AccountFixtures } from "./v2-account-fixtures.js";

const id = (suffix: number) => `00000000-0000-4000-8000-${String(suffix).padStart(12, "0")}`;
const dogSizeFees = (amounts: readonly [number, number, number, number], billingBasis: ["pet"] | ["visit"] | ["night"] | ["hour"]) =>
  APPROVED_DOG_SIZE_BANDS.map((band, index) => ({
    policyId: id(201), bandLabel: band.label, state: "configured" as const,
    method: "fixed_amount" as const, amountCentavos: amounts[index], billingBasis,
  }));
const service = (suffix: number, name: string, description: string,
  advertisedPrice: ProviderCatalog["services"][number]["advertisedPrice"],
  advertisedBasis: ProviderCatalog["services"][number]["advertisedBasis"],
  durationOptions: ProviderCatalog["services"][number]["durationOptions"] = [],
  sizeSurcharges: ProviderCatalog["services"][number]["sizeSurcharges"] = [],
  petTypes: ProviderCatalog["services"][number]["petTypes"] = ["Dog"],
  additionalPetFee: ProviderCatalog["services"][number]["additionalPetFee"] = { state: "unconfigured" }):
  ProviderCatalog["services"][number] => ({
  id: id(suffix), name, description, imagePaths: [], petTypes, durationOptions, durationPrices: [],
  active: false, advertisedPrice, advertisedBasis, chargeBasis: null,
  coverageRestriction: null, sizeSurcharges, additionalPetFee,
  requireNondecreasingSizeFees: true,
});
const addOn = (suffix: number, name: string, description: string,
  advertisedPrice: ProviderCatalog["addOns"][number]["advertisedPrice"],
  advertisedBasis: ProviderCatalog["addOns"][number]["advertisedBasis"],
  serviceIds: string[], coverageRestriction: string | null = null,
  kind: ProviderCatalog["addOns"][number]["kind"] = "standard"):
  ProviderCatalog["addOns"][number] => ({
  id: id(suffix), name, description, advertisedPrice, advertisedBasis,
  kind, chargeBasis: null, serviceIds, quantityLimit: null,
  coverageRestriction, active: false,
});
const sizeAddOns = (startSuffix: number, name: string, amounts: readonly [number, number, number, number],
  advertisedBasis: ["visit"] | ["night"] | ["hour"], serviceId: string,
  kind: ProviderCatalog["addOns"][number]["kind"] = "standard") =>
  APPROVED_DOG_SIZE_BANDS.map((band, index) => addOn(
    startSuffix + index, `${name} (${band.label})`, `${name} for ${band.label} dogs.`,
    { method: "fixed", amountCentavos: amounts[index] }, advertisedBasis, [serviceId], null, kind));

const walkingId = id(301);
const vetRunId = id(302);
const homeVisitId = id(303);
const stayInId = id(304);
const weddingId = id(305);

export const petNannyCatalogFixture: ProviderCatalog = {
  providerId: v2AccountFixtures.petNanny.id,
  version: 1, currency: "PHP", source: "mock",
  sizePolicies: [{ id: id(201), petType: "Dog", active: true,
    bands: APPROVED_DOG_SIZE_BANDS.map((band) => ({ ...band })) }],
  services: [
    service(301, "Dog Walking & Outings",
      "Transportation is separate; dogs may be walked together only when the Pet Nanny determines it is safe.",
      { method: "starting", fromCentavos: 35000 }, ["visit"],
      [{ value: 30, unit: "minute" }], dogSizeFees([0, 10000, 20000, 30000], ["visit"]), ["Dog"]),
    service(302, "Vet Runs & Grooming Companion",
      "Veterinary, grooming, medication, and transportation fees are excluded.",
      { method: "starting", fromCentavos: 70000 }, ["visit"],
      [{ value: 2, unit: "hour" }], dogSizeFees([0, 15000, 30000, 50000], ["visit"]), ["Dog"]),
    service(303, "Home Visit Pet Sitting",
      "Clients may book one or multiple visits per day; transportation is separate and based on location and trips required.",
      { method: "starting", fromCentavos: 50000 }, ["visit"],
      [{ value: 60, unit: "minute" }], dogSizeFees([0, 10000, 20000, 35000], ["visit"]), ["Dog", "Cat"]),
    service(304, "Overnight / 24-Hour Stay-in Pet Sitting",
      "The Pet Nanny remains at the client's residence for 24 consecutive hours, including daytime care and overnight companionship. Transportation and location surcharges are separate. The fur-parent provides simple everyday meals for the Pet Nanny. Check-in and checkout are recorded through Time Mark App.",
      { method: "starting", fromCentavos: 120000 }, ["night"],
      [{ value: 24, unit: "hour" }], dogSizeFees([0, 20000, 40000, 60000], ["night"]), ["Dog", "Cat"]),
    service(305, "Wedding Pet Handler",
      "Includes wedding preparation, ceremony assistance, and photoshoot handling within booked hours. Transportation and additional handlers are separate.",
      { method: "starting", fromCentavos: 50000 }, ["hour"],
      [{ value: 3, unit: "hour" }], dogSizeFees([0, 10000, 20000, 30000], ["hour"]), ["Dog"]),
  ],
  addOns: [
    addOn(401, "Medication care", "Medication care with final tier and eligibility confirmed per booking.",
      { method: "range", minCentavos: 15000, maxCentavos: 30000 }, null, [walkingId, vetRunId, homeVisitId, stayInId]),
    addOn(402, "Premium add-ons", "Premium care options; included options and applicability are confirmed per booking.",
      { method: "fixed", amountCentavos: 20000 }, ["day"], [homeVisitId, stayInId]),
    addOn(403, "Meet & Greet", "One-time assessment for anxious, shy, fearful, reactive, or snapping/aggressive dogs; reassessment may be needed if behavior changes significantly.",
      { method: "range", minCentavos: 50000, maxCentavos: 80000 }, null, [walkingId, vetRunId, homeVisitId, stayInId, weddingId]),
    addOn(411, "Transportation", "Charged separately based on location, assigned Pet Nanny, and travel requirements.",
      { method: "quotation" }, null, [walkingId, vetRunId, homeVisitId, stayInId, weddingId]),
    addOn(409, "Additional cat for home visit", "Additional cat charged per visit.",
      { method: "fixed", amountCentavos: 10000 }, ["visit"], [homeVisitId]),
    addOn(410, "Additional cat for 24-hour stay", "Additional cat charged per night.",
      { method: "fixed", amountCentavos: 20000 }, ["night"], [stayInId]),
    ...sizeAddOns(420, "Additional dog per walking session", [15000, 20000, 25000, 35000], ["visit"], walkingId),
    ...sizeAddOns(430, "Additional dog per vet/grooming trip", [25000, 35000, 45000, 60000], ["visit"], vetRunId),
    ...sizeAddOns(440, "Additional dog per home visit", [15000, 20000, 30000, 40000], ["visit"], homeVisitId),
    ...sizeAddOns(450, "Additional dog per 24-hour stay", [25000, 35000, 45000, 60000], ["night"], stayInId),
    ...sizeAddOns(460, "Additional dog per wedding-handler hour", [15000, 20000, 30000, 40000], ["hour"], weddingId),
    ...sizeAddOns(470, "Walking overtime: additional 15 minutes", [10000, 10000, 10000, 10000], ["visit"], walkingId, "overtime"),
    ...sizeAddOns(480, "Walking overtime: additional 30 minutes", [15000, 15000, 15000, 15000], ["visit"], walkingId, "overtime"),
    ...sizeAddOns(490, "Vet/grooming overtime: additional hour", [15000, 15000, 15000, 15000], ["hour"], vetRunId, "overtime"),
    ...sizeAddOns(500, "Home visit overtime: additional 30 minutes", [15000, 15000, 15000, 15000], ["visit"], homeVisitId, "overtime"),
    ...sizeAddOns(510, "Home visit overtime: additional 60 minutes", [25000, 25000, 25000, 25000], ["visit"], homeVisitId, "overtime"),
    ...sizeAddOns(520, "Stay-in overtime: additional hour", [20000, 20000, 20000, 20000], ["hour"], stayInId, "overtime"),
    ...sizeAddOns(530, "Wedding-handler overtime: additional hour", [50000, 60000, 70000, 80000], ["hour"], weddingId, "overtime"),
  ],
};
