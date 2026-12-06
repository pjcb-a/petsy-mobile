import assert from "node:assert/strict";
import test from "node:test";
import { v2AccountFixtures } from "../../testing/v2-account-fixtures.js";

import {
  accountRoleSchema, applicationStatusSchema, canTransitionApplication,
  canTransitionOperational, canTransitionPartnership, canTransitionVerification,
  isProviderEligible, operationalStatusSchema, partnershipStatusSchema,
  providerTypeSchema, verificationStatusSchema,
} from "./model.js";

test("V2 roles, provider types, and independent statuses accept only approved values", () => {
  for (const role of ["pet_owner", "pet_sitter", "pet_business_owner", "admin"])
    assert.equal(accountRoleSchema.safeParse(role).success, true);
  for (const invalid of ["visitor", "owner", "sitter", "pet-business"])
    assert.equal(accountRoleSchema.safeParse(invalid).success, false);
  assert.equal(providerTypeSchema.safeParse("organization").success, true);
  assert.equal(providerTypeSchema.safeParse("independent").success, true);
  assert.equal(providerTypeSchema.safeParse("employee").success, false);
  assert.deepEqual(applicationStatusSchema.options, ["draft", "submitted", "under_review",
    "changes_requested", "approved", "rejected"]);
  assert.deepEqual(verificationStatusSchema.options, ["unverified", "pending", "verified", "revoked"]);
  assert.deepEqual(partnershipStatusSchema.options, ["non_partner", "active_partner", "former_partner"]);
  assert.deepEqual(operationalStatusSchema.options, ["inactive", "active", "suspended"]);
});

test("only approved actors and transitions can move provider states", () => {
  assert.equal(canTransitionApplication("draft", "submitted", "applicant"), true);
  assert.equal(canTransitionApplication("submitted", "under_review", "admin"), true);
  assert.equal(canTransitionApplication("under_review", "changes_requested", "admin"), true);
  assert.equal(canTransitionApplication("changes_requested", "submitted", "applicant"), true);
  assert.equal(canTransitionApplication("under_review", "approved", "admin"), true);
  assert.equal(canTransitionApplication("under_review", "rejected", "admin"), true);
  assert.equal(canTransitionApplication("submitted", "approved", "applicant"), false);
  assert.equal(canTransitionApplication("approved", "submitted", "admin"), false);
  assert.equal(canTransitionVerification("pending", "verified", false), false);
  assert.equal(canTransitionVerification("verified", "revoked", true), true);
  assert.equal(canTransitionPartnership("non_partner", "active_partner", false), false);
  assert.equal(canTransitionPartnership("former_partner", "active_partner", true), true);
  assert.equal(canTransitionOperational("suspended", "active", true, false), false);
  assert.equal(canTransitionOperational("suspended", "active", true, true), true);
});

test("one Pet Nanny organization provider is eligible only after independent activation gates", () => {
  const fixture = v2AccountFixtures.petNanny;
  const petNanny = {
    ...fixture,
    accountRestricted: false, onboardingComplete: true,
    applicationApproved: fixture.applicationStatus === "approved",
    publicProfileComplete: true,
    launchEligible: true,
  };
  assert.equal(isProviderEligible(petNanny), true);
  const independentNonPartner = { ...petNanny, providerType: "independent",
    partnershipStatus: "non_partner" };
  assert.equal(isProviderEligible(independentNonPartner), true);
  assert.equal(isProviderEligible({ ...petNanny, operationalStatus: "suspended" }), false);
  assert.equal(isProviderEligible({ ...petNanny, applicationApproved: false }), false);
  assert.equal(isProviderEligible({ ...petNanny, verificationStatus: "pending" }), false);
  assert.equal(isProviderEligible({ ...petNanny, accountRestricted: true }), false);
  assert.equal(isProviderEligible({ ...petNanny, role: "pet_owner" }), false);
});

test("development fixtures have distinct single-role identities and provider states", () => {
  const fixtures = Object.values(v2AccountFixtures);
  assert.equal(new Set(fixtures.map((fixture) => fixture.id)).size, fixtures.length);
  for (const fixture of fixtures) assert.equal(accountRoleSchema.safeParse(fixture.role).success, true);
  assert.equal(v2AccountFixtures.petOwner.role, "pet_owner");
  assert.equal(v2AccountFixtures.businessOwner.role, "pet_business_owner");
  assert.equal(v2AccountFixtures.businessOwner.applicationStatus, "approved");
  assert.equal(v2AccountFixtures.businessOwner.operationalStatus, "active");
  assert.equal(v2AccountFixtures.admin.role, "admin");
  assert.equal(v2AccountFixtures.independentSitter.providerType, "independent");
  assert.equal(v2AccountFixtures.independentSitter.applicationStatus, "approved");
  assert.equal(v2AccountFixtures.petNanny.providerType, "organization");
  assert.equal(v2AccountFixtures.pendingSitter.verificationStatus, "pending");
  assert.equal(v2AccountFixtures.suspendedSitter.operationalStatus, "suspended");
});
