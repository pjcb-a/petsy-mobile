import assert from "node:assert/strict";
import test from "node:test";

import { APPROVED_DOG_SIZE_BANDS, providerCatalogSchema, type ProviderCatalog } from "./model.js";
import { estimateCatalogPrice, estimateRequestSchema, type EstimatePet,
  type EstimateRequest } from "./estimate.js";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const providerId = id(1), serviceId = id(2), policyId = id(3), addOnId = id(4);
const pets: EstimatePet[] = [
  { id: id(101), petType: "Dog", weightKg: 10 },
  { id: id(102), petType: "Dog", weightKg: 45.5 },
];
const request = (): EstimateRequest => ({ providerId, serviceId,
  petIds: pets.map((pet) => pet.id), dates: ["2099-01-01", "2099-01-02"],
  duration: { value: 1.5, unit: "hour" }, visitsPerDate: null, addOns: [] });
const hypotheticalCatalog = (): ProviderCatalog => ({
  providerId, version: 1, source: "authorized", currency: "PHP",
  sizePolicies: [{ id: policyId, petType: "Dog", active: true,
    bands: APPROVED_DOG_SIZE_BANDS.map((band) => ({ ...band })) }],
  services: [{ id: serviceId, name: "Hypothetical pet care", description: "Test-only care service.",
    imagePaths: [], petTypes: ["Dog"], durationOptions: [{ value: 1.5, unit: "hour" }],
    durationPrices: [], active: true, advertisedPrice: { method: "fixed", amountCentavos: 10000 },
    advertisedBasis: ["pet", "hour"], chargeBasis: ["pet", "hour"], coverageRestriction: null,
    additionalPetFee: { state: "not_applicable" },
    sizeSurcharges: [0, 1000, 2000, 3000].map((amount, index) => ({
      policyId, bandLabel: APPROVED_DOG_SIZE_BANDS[index].label, state: "configured" as const,
      method: "fixed_amount" as const, amountCentavos: amount,
      billingBasis: ["pet", "hour"] as ["pet", "hour"],
    })), requireNondecreasingSizeFees: true }],
  addOns: [{ id: addOnId, name: "Hypothetical extra", description: "Test-only extra.",
    kind: "standard", advertisedPrice: { method: "fixed", amountCentavos: 500 },
    advertisedBasis: ["booking"], chargeBasis: ["booking"], serviceIds: [serviceId],
    quantityLimit: { min: 1, max: 3 }, coverageRestriction: null, active: true }],
});

test("each dog weight boundary and decimal maps to one approved band", () => {
  const catalog = hypotheticalCatalog();
  for (const [weight, expected] of [[0.1, "Small"], [10, "Small"], [10.01, "Medium"],
    [26, "Medium"], [26.01, "Large"], [45, "Large"], [45.01, "XL/Giant"]] as const) {
    const input = request(); input.petIds = [pets[0].id];
    const result = estimateCatalogPrice(catalog, input, [{ ...pets[0], weightKg: weight }], true);
    assert.equal(result.status, "estimate");
    assert.equal(result.snapshot.pets[0].classification, expected);
  }
});

test("saved size categories use matching provider catalog bands without raw weights", () => {
  const input = request(); input.petIds = [pets[0].id];
  const result = estimateCatalogPrice(hypotheticalCatalog(), input,
    [{ ...pets[0], weightKg: null, sizeCategory: "Medium" }], true);
  assert.equal(result.status, "estimate");
  assert.equal(result.snapshot.pets[0].weightKg, null);
  assert.equal(result.snapshot.pets[0].classification, "Medium");
  assert.equal(result.snapshot.pets[0].sizeSurchargeCentavos, 3000);
  const mismatch = estimateCatalogPrice(hypotheticalCatalog(), input,
    [{ ...pets[0], weightKg: null, sizeCategory: "Toy" }], true);
  assert.equal(mismatch.status, "incomplete_configuration");
});

test("hypothetical multi-pet hourly, size, date, and add-on quantities stay separate", () => {
  const catalog = hypotheticalCatalog();
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
  const input = request(); input.addOns = [{ id: addOnId, quantity: 2,
    petIds: null, billableMinutes: null }];
  const result = estimateCatalogPrice(catalog, input, pets, true, "2099-01-01T00:00:00.000Z");
  assert.equal(result.status, "estimate");
  assert.equal(result.snapshot.totalCentavos, 70000);
  assert.deepEqual(result.snapshot.lines.map((item) => item.amountCentavos), [60000, 0, 9000, 1000]);
  assert.deepEqual(result.snapshot.pets.map((pet) => [pet.classification, pet.sizeSurchargeCentavos]),
    [["Small", 0], ["XL/Giant", 9000]]);
  assert.equal(result.snapshot.catalogVersion, 1);
  catalog.services[0].advertisedPrice = { method: "fixed", amountCentavos: 999999 };
  const changedPet = { ...pets[0], weightKg: 30 };
  assert.equal(result.snapshot.totalCentavos, 70000);
  assert.equal(result.snapshot.pets[0].weightKg, 10);
  assert.equal(changedPet.weightKg, 30);
});

test("missing size and unconfigured size fees never become zero", () => {
  const catalog = hypotheticalCatalog();
  const input = request(); input.petIds = [pets[0].id];
  assert.equal(estimateCatalogPrice(catalog, input, [{ ...pets[0], weightKg: null }], true).status,
    "invalid_booking");
  catalog.services[0].sizeSurcharges[0] = { policyId, bandLabel: "Small", state: "unconfigured" };
  assert.equal(estimateCatalogPrice(catalog, input, [pets[0]], true).status,
    "incomplete_configuration");
  assert.equal(estimateCatalogPrice(catalog, input, [pets[0]], true).snapshot.totalCentavos, null);
});

test("additional-pet policy is stored but never silently charged", () => {
  const catalog = hypotheticalCatalog();
  const service = catalog.services[0];
  service.additionalPetFee = { state: "configured", method: "fixed_amount",
    amountCentavos: 0, billingBasis: ["pet"], petTypes: ["Dog"] };
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
  const result = estimateCatalogPrice(catalog, request(), pets, true);
  assert.equal(result.status, "incomplete_configuration");
  assert.equal(result.snapshot.totalCentavos, null);
  service.additionalPetFee = { state: "unconfigured" };
  assert.equal(estimateCatalogPrice(catalog, request(), pets, true).status, "incomplete_configuration");
  service.additionalPetFee = { state: "configured", method: "fixed_amount",
    amountCentavos: 0, billingBasis: ["pet"], petTypes: ["Dog"] };
  service.advertisedPrice = { method: "quotation" }; service.chargeBasis = null;
  service.advertisedBasis = null;
  assert.equal(estimateCatalogPrice(catalog, request(), pets, true).status, "quotation_required");
  service.advertisedPrice = { method: "fixed", amountCentavos: 10000 };
  service.chargeBasis = ["pet", "hour"]; service.advertisedBasis = ["pet", "hour"];
  const onePet = request(); onePet.petIds = [pets[0].id];
  assert.equal(estimateCatalogPrice(catalog, onePet, [pets[0]], true).status, "estimate");
  service.additionalPetFee = { state: "not_applicable" };
  assert.equal(estimateCatalogPrice(catalog, request(), pets, true).status, "estimate");
});

test("visit quantities and multiple dates multiply only the configured visit unit", () => {
  const catalog = hypotheticalCatalog();
  const service = catalog.services[0];
  service.durationOptions = []; service.sizeSurcharges = service.sizeSurcharges.map((fee) => ({
    policyId, bandLabel: fee.bandLabel, state: "not_applicable" }));
  service.advertisedPrice = { method: "fixed", amountCentavos: 15000 };
  service.advertisedBasis = ["visit"]; service.chargeBasis = ["visit"];
  const input = request(); input.duration = null; input.visitsPerDate = 2;
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).snapshot.totalCentavos, 60000);
  input.visitsPerDate = null;
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).status, "invalid_booking");
  input.duration = { value: 1, unit: "hour" };
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).status, "invalid_booking");
});

test("overnight packages require an exact configured duration price", () => {
  const catalog = hypotheticalCatalog();
  const service = catalog.services[0];
  service.durationOptions = [{ value: 12, unit: "hour" }, { value: 24, unit: "hour" }];
  service.durationPrices = [12, 24].map((hours, index) => ({
    duration: { value: hours, unit: "hour" },
    advertisedPrice: { method: "fixed", amountCentavos: index ? 180000 : 120000 },
    advertisedBasis: ["night"], chargeBasis: ["night"] }));
  service.sizeSurcharges = service.sizeSurcharges.map((fee) => ({ policyId,
    bandLabel: fee.bandLabel, state: "not_applicable" }));
  const input = request(); input.duration = { value: 12, unit: "hour" };
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).snapshot.totalCentavos, 240000);
  input.duration = { value: 24, unit: "hour" };
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).snapshot.totalCentavos, 360000);
  service.durationPrices.pop();
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).status, "incomplete_configuration");
});

test("quotes, inactive services, unauthorized providers, and contradictory rates never yield totals", () => {
  const catalog = hypotheticalCatalog(), input = request();
  catalog.services[0].advertisedPrice = { method: "quotation" };
  catalog.services[0].chargeBasis = null; catalog.services[0].advertisedBasis = null;
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).status, "quotation_required");
  catalog.services[0].advertisedPrice = { method: "range", minCentavos: 10000, maxCentavos: 20000 };
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).status, "quotation_required");
  catalog.services[0].advertisedPrice = { method: "fixed", amountCentavos: 10000 };
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).status, "incomplete_configuration");
  catalog.services[0].active = false;
  assert.equal(estimateCatalogPrice(catalog, input, pets, true).status, "invalid_booking");
  catalog.services[0].active = true;
  assert.equal(estimateCatalogPrice(catalog, input, pets, false).status, "invalid_booking");
});

test("fractional centavos are rejected rather than rounded and malformed totals are rejected", () => {
  const catalog = hypotheticalCatalog();
  catalog.sizePolicies = [];
  const service = catalog.services[0]; service.sizeSurcharges = [];
  service.advertisedBasis = ["hour"]; service.chargeBasis = ["hour"];
  service.durationOptions = [{ value: 0.5, unit: "hour" }];
  service.advertisedPrice = { method: "fixed", amountCentavos: 1 };
  const input = request(); input.petIds = [pets[0].id]; input.dates = ["2099-01-01"];
  input.duration = { value: 0.5, unit: "hour" };
  assert.equal(estimateCatalogPrice(catalog, input, [pets[0]], true).status, "incomplete_configuration");
  service.advertisedPrice = { method: "fixed", amountCentavos: 2 };
  assert.equal(estimateCatalogPrice(catalog, input, [pets[0]], true).snapshot.totalCentavos, 1);
  assert.equal(estimateRequestSchema.safeParse({ ...input, totalCentavos: 1 }).success, false);
});
