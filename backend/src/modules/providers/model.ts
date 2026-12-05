import { z } from "zod";

export const accountRoleSchema = z.enum(["pet_owner", "pet_sitter", "pet_business_owner", "admin"]);
export const providerTypeSchema = z.enum(["independent", "organization"]);
export const applicationStatusSchema = z.enum([
  "draft", "submitted", "under_review", "changes_requested", "approved", "rejected",
]);
export const verificationStatusSchema = z.enum(["unverified", "pending", "verified", "revoked"]);
export const partnershipStatusSchema = z.enum(["non_partner", "active_partner", "former_partner"]);
export const operationalStatusSchema = z.enum(["inactive", "active", "suspended"]);

export type AccountRole = z.infer<typeof accountRoleSchema>;
export type ProviderType = z.infer<typeof providerTypeSchema>;
export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;
export type VerificationStatus = z.infer<typeof verificationStatusSchema>;
export type PartnershipStatus = z.infer<typeof partnershipStatusSchema>;
export type OperationalStatus = z.infer<typeof operationalStatusSchema>;

const applicationTransitions: Record<ApplicationStatus, Partial<Record<ApplicationStatus, "applicant" | "admin">>> = {
  draft: { submitted: "applicant" },
  submitted: { under_review: "admin" },
  under_review: { changes_requested: "admin", approved: "admin", rejected: "admin" },
  changes_requested: { submitted: "applicant" },
  approved: {},
  rejected: {},
};
const verificationTransitions: Record<VerificationStatus, readonly VerificationStatus[]> = {
  unverified: ["pending"], pending: ["verified", "unverified"],
  verified: ["revoked"], revoked: ["pending"],
};
const partnershipTransitions: Record<PartnershipStatus, readonly PartnershipStatus[]> = {
  non_partner: ["active_partner"], active_partner: ["former_partner"],
  former_partner: ["active_partner"],
};
const operationalTransitions: Record<OperationalStatus, readonly OperationalStatus[]> = {
  inactive: ["active", "suspended"], active: ["inactive", "suspended"],
  suspended: ["inactive", "active"],
};

export function canTransitionApplication(from: ApplicationStatus, to: ApplicationStatus,
  actor: "applicant" | "admin") {
  return applicationTransitions[from][to] === actor;
}
export const canTransitionVerification = (from: VerificationStatus, to: VerificationStatus,
  authorized: boolean) => authorized && verificationTransitions[from].includes(to);
export const canTransitionPartnership = (from: PartnershipStatus, to: PartnershipStatus,
  isAdmin: boolean) => isAdmin && partnershipTransitions[from].includes(to);
export const canTransitionOperational = (from: OperationalStatus, to: OperationalStatus,
  authorized: boolean, activationChecksPassed: boolean) =>
  authorized && operationalTransitions[from].includes(to) &&
  (to !== "active" || activationChecksPassed);

export type ProviderEligibility = {
  role: AccountRole;
  accountRestricted: boolean;
  onboardingComplete: boolean;
  applicationApproved: boolean;
  verificationStatus: VerificationStatus;
  operationalStatus: OperationalStatus;
  publicProfileComplete: boolean;
  launchEligible: boolean;
};

export function isProviderEligible(input: ProviderEligibility): boolean {
  return (input.role === "pet_sitter" || input.role === "pet_business_owner") &&
    !input.accountRestricted && input.onboardingComplete && input.applicationApproved &&
    input.verificationStatus === "verified" && input.operationalStatus === "active" &&
    input.publicProfileComplete && input.launchEligible;
}
