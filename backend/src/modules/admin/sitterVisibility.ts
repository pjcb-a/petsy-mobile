export type SitterVisibilityReadinessInput = {
  classification: string | null;
  workspaceEligible: boolean;
  profileComplete: boolean;
  verificationStatus: string | null;
  operationalStatus: string | null;
};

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
