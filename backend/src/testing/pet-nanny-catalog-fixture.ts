import { APPROVED_DOG_SIZE_BANDS, type ProviderCatalog } from "../modules/catalog/model.js";
import { v2AccountFixtures } from "./v2-account-fixtures.js";

const id = (suffix: number) => `00000000-0000-4000-8000-${String(suffix).padStart(12, "0")}`;
const dogSizeFees = (amounts: readonly [number, number, number, number], billingBasis: ["pet"] | ["visit"] | ["night"]) =>
  APPROVED_DOG_SIZE_BANDS.map((band, index) => ({
    policyId: id(201), bandLabel: band.label, state: "configured" as const,
    method: "fixed_amount" as const, amountCentavos: amounts[index], billingBasis,
  }));
const service = (suffix: number, name: string, description: string,
  advertisedPrice: ProviderCatalog["services"][number]["advertisedPrice"],
  advertisedBasis: ProviderCatalog["services"][number]["advertisedBasis"],
  durationOptions: ProviderCatalog["services"][number]["durationOptions"] = [],
  sizeSurcharges: ProviderCatalog["services"][number]["sizeSurcharges"] = []):
  ProviderCatalog["services"][number] => ({
  id: id(suffix), name, description, imagePaths: [], petTypes: null, durationOptions, durationPrices: [],
  active: false, advertisedPrice, advertisedBasis, chargeBasis: null,
  coverageRestriction: null, sizeSurcharges, additionalPetFee: { state: "unconfigured" },
  requireNondecreasingSizeFees: false,
});
const addOn = (suffix: number, name: string, description: string,
  advertisedPrice: ProviderCatalog["addOns"][number]["advertisedPrice"],
  advertisedBasis: ProviderCatalog["addOns"][number]["advertisedBasis"],
  coverageRestriction: string | null = null,
  kind: ProviderCatalog["addOns"][number]["kind"] = "standard"):
  ProviderCatalog["addOns"][number] => ({
  id: id(suffix), name, description, advertisedPrice, advertisedBasis,
  kind, chargeBasis: null,
  serviceIds: [], quantityLimit: null,
  coverageRestriction, active: false,
});

// Source-confirmed advertising only. This fixture creates no Auth user,
// production catalog, bookable service, add-on applicability, or final rate.
export const petNannyCatalogFixture: ProviderCatalog = {
  providerId: v2AccountFixtures.petNanny.id,
  version: 1, currency: "PHP", source: "mock",
  sizePolicies: [{ id: id(201), petType: "Dog", active: true,
    bands: APPROVED_DOG_SIZE_BANDS.map((band) => ({ ...band })) }],
  services: [
    service(301, "Dog Walking & Outings",
      "Customized walks and outings; starting price is PHP 500 per pet.",
      { method: "starting", fromCentavos: 50000 }, ["pet"], [],
      dogSizeFees([0, 10000, 20000, 35000], ["pet"])),
    service(302, "Vet Runs & Grooming Companion",
      "Pickup, appointment management, and return drop-off; starting price is PHP 500 per visit.",
      { method: "starting", fromCentavos: 50000 }, ["visit"], [],
      dogSizeFees([0, 15000, 30000, 50000], ["visit"])),
    service(303, "Overnight-Pet Sitting",
      "12-hour or 24-hour overnight stay; starting price is PHP 1,200 per night.",
      { method: "starting", fromCentavos: 120000 }, ["night"],
      [{ value: 12, unit: "hour" }, { value: 24, unit: "hour" }],
      dogSizeFees([0, 10000, 20000, 50000], ["night"])),
    service(304, "Stay-in Pet Sitting",
      "Hourly care, overnight stays, or multi-day visits; starting price is PHP 500 per pet.",
      { method: "starting", fromCentavos: 50000 }, ["pet"]),
    service(305, "Wedding Pet Handler",
      "Event pet handling and personalized care; starting price is PHP 500 per visit.",
      { method: "starting", fromCentavos: 50000 }, ["visit"]),
  ],
  addOns: [
    addOn(401, "Medication care", "Medication support; tier and billing unit unconfirmed.",
      { method: "range", minCentavos: 15000, maxCentavos: 30000 }, null),
    addOn(402, "Premium add-ons", "Specific included options and per-pet treatment unconfirmed.",
      { method: "fixed", amountCentavos: 20000 }, ["day"]),
    addOn(403, "Pet taxi", "Pet taxi within Daet; trip billing unit unconfirmed.",
      { method: "fixed", amountCentavos: 35000 }, null, "Within Daet only"),
    addOn(404, "Overtime", "Extra care time; trigger and rounding unconfirmed.",
      { method: "fixed", amountCentavos: 20000 }, ["hour"], null, "overtime"),
    addOn(405, "Wi-Fi CCTV and automatic feeder setup",
      "Inquiry-based setup for monitoring while away; no advertised numeric price.",
      { method: "quotation" }, null),
  ],
};
