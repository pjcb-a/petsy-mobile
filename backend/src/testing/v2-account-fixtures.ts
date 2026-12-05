import type {
  AccountRole, ApplicationStatus, OperationalStatus, PartnershipStatus,
  ProviderType, VerificationStatus,
} from "../modules/providers/model.js";

type AccountFixture = {
  id: string;
  role: AccountRole;
  providerType?: ProviderType;
  applicationStatus?: ApplicationStatus;
  verificationStatus?: VerificationStatus;
  partnershipStatus?: PartnershipStatus;
  operationalStatus?: OperationalStatus;
};

// Model-only test identities. These are not Supabase Auth users or credentials.
export const v2AccountFixtures = {
  petOwner: {
    id: "00000000-0000-4000-8000-000000000101", role: "pet_owner",
  },
  independentSitter: {
    id: "00000000-0000-4000-8000-000000000102", role: "pet_sitter",
    providerType: "independent", applicationStatus: "draft",
    verificationStatus: "unverified", partnershipStatus: "non_partner",
    operationalStatus: "inactive",
  },
  businessOwner: {
    id: "00000000-0000-4000-8000-000000000103", role: "pet_business_owner",
    applicationStatus: "draft", verificationStatus: "unverified",
    partnershipStatus: "non_partner", operationalStatus: "inactive",
  },
  admin: {
    id: "00000000-0000-4000-8000-000000000104", role: "admin",
  },
  petNanny: {
    id: "00000000-0000-4000-8000-000000000105", role: "pet_sitter",
    providerType: "organization", applicationStatus: "approved",
    verificationStatus: "verified", partnershipStatus: "active_partner",
    operationalStatus: "active",
  },
  pendingSitter: {
    id: "00000000-0000-4000-8000-000000000106", role: "pet_sitter",
    providerType: "independent", applicationStatus: "submitted",
    verificationStatus: "pending", partnershipStatus: "non_partner",
    operationalStatus: "inactive",
  },
  suspendedSitter: {
    id: "00000000-0000-4000-8000-000000000107", role: "pet_sitter",
    providerType: "organization", applicationStatus: "approved",
    verificationStatus: "verified", partnershipStatus: "former_partner",
    operationalStatus: "suspended",
  },
} as const satisfies Record<string, AccountFixture>;
