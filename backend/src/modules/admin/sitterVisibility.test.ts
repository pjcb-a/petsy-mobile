import assert from "node:assert/strict";
import test from "node:test";

import { sitterVisibilityReadiness } from "./sitterVisibility.js";

test("complete independent sitter can be made visible after workspace approval", () => {
  assert.deepEqual(sitterVisibilityReadiness({
    classification: "independent",
    workspaceEligible: true,
    profileComplete: true,
    verificationStatus: "unverified",
    operationalStatus: "inactive",
  }), { canEnableVisibility: true, blockers: [] });
});

test("incomplete sitter is blocked from enabling visibility with actionable guidance", () => {
  const readiness = sitterVisibilityReadiness({
    classification: "independent",
    workspaceEligible: false,
    profileComplete: false,
    verificationStatus: "unverified",
    operationalStatus: "inactive",
  });
  assert.equal(readiness.canEnableVisibility, false);
  assert.equal(readiness.blockers.length, 2);
  assert.match(readiness.blockers[0], /Approve the application or verify/);
  assert.match(readiness.blockers[1], /service listing and applicable calendar/);
});

test("organization visibility explains verification and operational requirements", () => {
  const readiness = sitterVisibilityReadiness({
    classification: "organization",
    workspaceEligible: true,
    profileComplete: true,
    verificationStatus: "pending",
    operationalStatus: "inactive",
  });
  assert.equal(readiness.canEnableVisibility, false);
  assert.match(readiness.blockers.join(" "), /must be verified/);
  assert.match(readiness.blockers.join(" "), /operations must be active/);
});

test("verified and active organization can be made visible after setup is complete", () => {
  assert.deepEqual(sitterVisibilityReadiness({
    classification: "organization",
    workspaceEligible: true,
    profileComplete: true,
    verificationStatus: "verified",
    operationalStatus: "active",
  }), { canEnableVisibility: true, blockers: [] });
});
