export type SitterVisibilityReadinessInput = {
  classification: string | null;
  workspaceEligible: boolean;
  profileComplete: boolean;
  verificationStatus: string | null;
  operationalStatus: string | null;
};

export type SitterActivationReadinessInput = {
  applicationApproved: boolean;
  onboardingComplete: boolean;
  verificationStatus: string | null;
  profileComplete: boolean;
};

export function sitterActivationReadiness(input: SitterActivationReadinessInput) {
  const blockers: string[] = [];

  if (!input.applicationApproved) {
    blockers.push("Approve the sitter application before activating operations.");
  }
  if (!input.onboardingComplete) {
    blockers.push("Complete the sitter onboarding profile before activating operations.");
  }
  if (input.verificationStatus !== "verified") {
    blockers.push(input.verificationStatus === "pending"
      ? "Complete verification review and mark the sitter verified before activating operations."
      : input.verificationStatus === "revoked"
        ? "Reverify the sitter before activating operations."
        : "Start verification review, then mark the sitter verified before activating operations.");
  }
  if (!input.profileComplete) {
    blockers.push("Complete the provider service listing before activating operations.");
  }

  return { canActivate: blockers.length === 0, blockers };
}

export function sitterVisibilityReadiness(input: SitterVisibilityReadinessInput) {
  const blockers: string[] = [];

  if (!input.workspaceEligible) {
    blockers.push("Approve the application or verify the submitted sitter, complete the provider profile, and resolve any account restriction or suspension.");
  }
  if (!input.profileComplete) {
    blockers.push("Complete the service listing and applicable calendar in the sitter workspace.");
  }
  if (input.classification === "organization" && input.verificationStatus !== "verified") {
    blockers.push("Organization sitters must be verified before they can appear to Pet Owners.");
  }
  if (input.classification === "organization" && input.operationalStatus !== "active") {
    blockers.push("Organization operations must be active before the profile can appear to Pet Owners.");
  }

  return { canEnableVisibility: blockers.length === 0, blockers };
}
