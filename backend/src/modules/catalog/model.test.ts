import assert from "node:assert/strict";
import test from "node:test";

import { bookingPriceSnapshotSchema, legacyBookableCatalogService, providerCatalogSchema,
  providerMaySetSizePolicies } from "./model.js";
import { petNannyCatalogFixture } from "../../testing/pet-nanny-catalog-fixture.js";
import { validSitter } from "../../testing/sitter-fixture.js";
import { sitterSchema } from "../sitters/schema.js";

test("catalog booking entry requires an active whole-peso fixed rate and matching legacy unit", () => {
  const profile = sitterSchema.parse(validSitter);
  const service = structuredClone(petNannyCatalogFixture.services[0]);
  service.name = "Dog walking";
  service.active = true;
  service.petTypes = ["Dog"];
  service.advertisedPrice = { method: "fixed", amountCentavos: 35000 };
  service.advertisedBasis = ["visit"];
  service.chargeBasis = ["visit"];
  assert.equal(legacyBookableCatalogService(service, profile), false);
  profile.listing.services[0].unit = "visit";
  assert.equal(legacyBookableCatalogService(service, profile), true);
  service.advertisedPrice = { method: "fixed", amountCentavos: 30000 };
  assert.equal(legacyBookableCatalogService(service, profile), true);
  service.advertisedPrice = { method: "fixed", amountCentavos: 30050 };
  assert.equal(legacyBookableCatalogService(service, profile), false);
  service.active = false;
  assert.equal(legacyBookableCatalogService(service, profile), false);
});

const copy = () => structuredClone(petNannyCatalogFixture);

test("mock Pet Nanny catalog preserves five services, five extras, and unresolved charges", () => {
  const catalog = copy();
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
  assert.equal(catalog.services.length, 5);
  assert.equal(catalog.addOns.length, 23);
  assert.equal(catalog.services.every((service) => !service.active && service.chargeBasis === null), true);
  assert.equal(catalog.addOns.every((addOn) => !addOn.active && addOn.serviceIds.length === 0), true);
  assert.deepEqual(catalog.services[2].advertisedPrice,
    { method: "starting", fromCentavos: 80000 });
  assert.equal(catalog.services[2].durationOptions.length, 2);
  assert.deepEqual(catalog.services.map((service) => service.durationOptions), [
    [{ value: 1, unit: "hour" }],
    [{ value: 2, unit: "hour" }],
    [{ value: 12, unit: "hour" }, { value: 24, unit: "hour" }],
    [{ value: 30, unit: "minute" }],
    [{ value: 1, unit: "hour" }, { value: 3, unit: "hour" }],
  ]);
  assert.deepEqual(catalog.services[2].durationPrices.map((price) => price.advertisedPrice), [
    { method: "fixed", amountCentavos: 80000 },
    { method: "fixed", amountCentavos: 100000 },
  ]);
  assert.deepEqual(catalog.services[0].additionalPetFee,
    { state: "configured", method: "fixed_amount", amountCentavos: 15000,
      billingBasis: ["visit"], petTypes: ["Dog"] });
});

test("mock Pet Nanny catalog records the supplied dog size price differences", () => {
  const catalog = copy();
  assert.deepEqual(catalog.services.slice(0, 3).map((service) =>
    service.sizeSurcharges.map((fee) => fee.state === "configured" ? fee.amountCentavos : null)),
  [[0, 10000, 20000, 35000], [0, 15000, 30000, 50000], [0, 10000, 20000, 40000]]);
  assert.deepEqual(catalog.services.slice(0, 3).map((service) =>
    service.sizeSurcharges.map((fee) => fee.state === "configured" ? fee.billingBasis : null)),
  [[ ["visit"], ["visit"], ["visit"], ["visit"] ],
    [ ["visit"], ["visit"], ["visit"], ["visit"] ],
    [ ["night"], ["night"], ["night"], ["night"] ]]);
});

test("catalog rejects invalid ranges, units, ownership, and add-on applicability", () => {
  const invalidRange = copy();
  invalidRange.services[2].advertisedPrice = { method: "range", minCentavos: 180000, maxCentavos: 120000 };
  assert.equal(providerCatalogSchema.safeParse(invalidRange).success, false);
  const duplicateUnits = copy();
  duplicateUnits.services[0].advertisedBasis = ["pet", "pet"];
  assert.equal(providerCatalogSchema.safeParse(duplicateUnits).success, false);
  const validCombined = copy();
  validCombined.services[0].chargeBasis = ["pet", "hour"];
  assert.equal(providerCatalogSchema.safeParse(validCombined).success, true);
  const foreignService = copy();
  foreignService.addOns[0].serviceIds = ["00000000-0000-4000-8000-000000009999"];
  assert.equal(providerCatalogSchema.safeParse(foreignService).success, false);
  const unrelated = copy();
  unrelated.addOns[0].serviceIds = [unrelated.services[0].id];
  assert.equal(providerCatalogSchema.safeParse(unrelated).success, true);
  unrelated.addOns[0].active = true;
  assert.equal(providerCatalogSchema.safeParse(unrelated).success, false);
  unrelated.addOns[0].chargeBasis = ["pet"];
  assert.equal(providerCatalogSchema.safeParse(unrelated).success, true);
  unrelated.addOns[0].kind = "overtime";
  assert.equal(providerCatalogSchema.safeParse(unrelated).success, false);
  unrelated.addOns[0].chargeBasis = ["hour"];
  assert.equal(providerCatalogSchema.safeParse(unrelated).success, true);
});

test("inactive drafts stay incomplete while active services need confirmed pricing configuration", () => {
  const catalog = copy();
  catalog.services.push({ ...structuredClone(catalog.services[0]),
    id: "00000000-0000-4000-8000-000000008888", name: "New care", description: "",
    active: false, advertisedPrice: null, petTypes: null, durationPrices: [],
    additionalPetFee: { state: "unconfigured" } });
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
  catalog.services.at(-1)!.active = true;
  assert.equal(providerCatalogSchema.safeParse(catalog).success, false);
  catalog.services.at(-1)!.advertisedPrice = { method: "quotation" };
  catalog.services.at(-1)!.advertisedBasis = null;
  catalog.services.at(-1)!.petTypes = ["Dog"];
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
  catalog.services.at(-1)!.durationOptions = [{ value: 12, unit: "hour" }];
  catalog.services.at(-1)!.durationPrices = [{ duration: { value: 24, unit: "hour" },
    advertisedPrice: { method: "fixed", amountCentavos: 10000 },
    advertisedBasis: ["hour"], chargeBasis: ["hour"] }];
  assert.equal(providerCatalogSchema.safeParse(catalog).success, false);
});

test("size rules cover positive weights without overlaps or gaps", () => {
  const bands = copy().sizePolicies[0].bands;
  assert.equal(bands[0].maxKg, 10);
  assert.equal(bands[1].maxKg, 26);
  assert.equal(bands[2].maxKg, 45);
  const gap = copy();
  gap.sizePolicies[0].bands[1].minKg = 10.01;
  assert.equal(providerCatalogSchema.safeParse(gap).success, false);
  const overlap = copy();
  overlap.sizePolicies[0].bands[1].minInclusive = true;
  assert.equal(providerCatalogSchema.safeParse(overlap).success, false);
  const wrongSpecies = copy();
  wrongSpecies.services[0].petTypes = ["Cat"];
  wrongSpecies.services[0].sizeSurcharges = [{
    policyId: wrongSpecies.sizePolicies[0].id, bandLabel: "Small", state: "unconfigured",
  }];
  assert.equal(providerCatalogSchema.safeParse(wrongSpecies).success, false);
  assert.equal(providerMaySetSizePolicies(copy().sizePolicies, []), true);
  const changed = copy();
  changed.sizePolicies[0].bands[0].maxKg = 11;
  changed.sizePolicies[0].bands[1].minKg = 11;
  assert.equal(providerCatalogSchema.safeParse(changed).success, true);
  assert.equal(providerMaySetSizePolicies(changed.sizePolicies, copy().sizePolicies), false);
});

test("size fee states distinguish unknown, zero, and inapplicable; ordered fees are validated", () => {
  const catalog = copy();
  const policyId = catalog.sizePolicies[0].id;
  catalog.services[0].petTypes = ["Dog"];
  catalog.services[0].sizeSurcharges = [
    { policyId, bandLabel: "Small", state: "configured", method: "fixed_amount",
      amountCentavos: 0, billingBasis: ["pet"] },
    { policyId, bandLabel: "Medium", state: "unconfigured" },
    { policyId, bandLabel: "Large", state: "not_applicable" },
  ];
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
  catalog.services[0].requireNondecreasingSizeFees = true;
  catalog.services[0].sizeSurcharges.push({ policyId, bandLabel: "XL/Giant",
    state: "configured", method: "fixed_amount", amountCentavos: 100,
    billingBasis: ["pet"] });
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
  catalog.services[0].sizeSurcharges[0] = { policyId, bandLabel: "Small",
    state: "configured", method: "fixed_amount", amountCentavos: 200,
    billingBasis: ["pet"] };
  assert.equal(providerCatalogSchema.safeParse(catalog).success, false);
});

test("additional-pet policy requires an explicit valid amount, basis, and supported species", () => {
  const catalog = copy();
  const service = catalog.services[0];
  service.petTypes = ["Dog"];
  service.additionalPetFee = { state: "configured", method: "fixed_amount",
    amountCentavos: 0, billingBasis: ["pet"], petTypes: ["Dog"] };
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
  service.additionalPetFee = { state: "configured", method: "fixed_amount",
    amountCentavos: -1, billingBasis: ["pet"], petTypes: ["Dog"] };
  assert.equal(providerCatalogSchema.safeParse(catalog).success, false);
  service.additionalPetFee = { state: "configured", method: "fixed_amount",
    amountCentavos: 100, billingBasis: ["pet"], petTypes: ["Cat"] };
  assert.equal(providerCatalogSchema.safeParse(catalog).success, false);
  service.additionalPetFee = { state: "not_applicable" };
  assert.equal(providerCatalogSchema.safeParse(catalog).success, true);
});

test("accepted booking snapshot needs a known centavo amount", () => {
  const catalog = copy();
  const snapshot = { providerId: catalog.providerId, catalogVersion: catalog.version,
    serviceId: catalog.services[0].id, capturedAt: new Date().toISOString(),
    kind: "estimate", currency: "PHP", amountCentavos: null, lineItems: null };
  assert.equal(bookingPriceSnapshotSchema.safeParse(snapshot).success, true);
  assert.equal(bookingPriceSnapshotSchema.safeParse({ ...snapshot, kind: "accepted" }).success, false);
  assert.equal(bookingPriceSnapshotSchema.safeParse({ ...snapshot, kind: "accepted",
    amountCentavos: 50000 }).success, true);
  assert.equal(bookingPriceSnapshotSchema.safeParse({ ...snapshot, kind: "accepted",
    amountCentavos: 50000, lineItems: [{ description: "Service", amountCentavos: 30000 }] }).success, false);
});
