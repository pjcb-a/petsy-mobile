import type { Basis, Price } from "@/features/sitterWorkspace/catalogTypes";

export const PET_SIZE_LABELS = ["Small", "Medium", "Large", "XL/Giant"] as const;
export type PetSizeLabel = (typeof PET_SIZE_LABELS)[number];
export type SizePricing = Record<PetSizeLabel, number>;
export type OvertimePricing = { label: string; amount: number; unit: "minute" | "hour" };
export type SitterAddOn = { name: string; price: number; description?: string };
export type AdditionalPricingOptions = {
  sizeRates: SizePricing;
  additionalDogRates?: SizePricing;
  additionalCatRate?: number;
  overtimeRates: OvertimePricing[];
};

export type CareService = {
  name: string;
  description: string;
  price: number;
  unit: "pet" | "visit" | "walk" | "night";
  additionalPricing?: AdditionalPricingOptions;
  scheduling?: {
    durationMinutes?: number;
    durationOptions?: number[];
    maxConcurrentAppointments?: number;
    minNoticeMinutes?: number;
    bufferMinutes?: number;
    overnightAvailability?: {
      weekdays: number[];
      checkIn: { start: string; end: string };
      checkOut: { start: string; end: string };
    };
  };
};

export function serviceDurationMinutes(service: CareService | undefined): number {
  const duration = service?.scheduling?.durationMinutes;
  return typeof duration === "number" && Number.isInteger(duration) && duration > 0 && duration <= 1440
    ? duration : 60;
}

type ProviderIdentity = {
  id: string;
  name: string;
  verificationStatus?: "unverified" | "pending" | "verified" | "revoked";
  partnershipStatus?: "non_partner" | "active_partner" | "former_partner";
  initials: string;
  imageUri?: string | null;
  websiteUrl?: string;
  facebookUrl?: string;
  area: string;
  coverage?: string;
  city: string;
  experience: string;
  careTypes: string[];
  advertisedRate?: { price: Price | null; basis: Basis[] | null } | null;
};

export type IndependentSitter = ProviderIdentity & {
  providerClassification: "independent";
  petTypes: string[];
  experienceYears: number;
  experienceYearsPlus?: boolean;
  careApproach: string;
  maxPets: number;
  maxPetsPlus?: boolean;
  longStayNights: number;
  introAvailable: boolean;
  addOns?: SitterAddOn[];
  services: CareService[];
};

export type OrganizationSitter = ProviderIdentity & {
  providerClassification: "organization";
  petTypes?: string[];
  services: { name: string; description: string }[];
  bookingDetails?: Pick<IndependentSitter, "experienceYears" | "careApproach" | "maxPets" | "longStayNights" | "introAvailable" | "services" | "petTypes" | "addOns"> &
    Pick<IndependentSitter, "experienceYearsPlus" | "maxPetsPlus">;
};

export type Sitter = IndependentSitter | OrganizationSitter;
export type BookableSitter = IndependentSitter | (OrganizationSitter & {
  bookingDetails: NonNullable<OrganizationSitter["bookingDetails"]>;
});
export type CareBookingSitter = Omit<IndependentSitter, "providerClassification"> & {
  providerClassification: "independent" | "organization";
};
export function hasBookableSitter(sitter: Sitter): sitter is BookableSitter {
  return sitter.providerClassification === "independent" || Boolean(sitter.bookingDetails);
}

export function hasOrganizationProviderProfile(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const profile = value as Record<string, unknown>;
  return typeof profile.name === "string" && profile.name.trim().length >= 2 &&
    typeof profile.address === "string" && profile.address.trim().length >= 5 &&
    typeof profile.description === "string" && profile.description.trim().length >= 20;
}

export function formatPeso(amount: number) {
  return `₱${amount.toLocaleString("en-PH")}`;
}

export function experienceLabel(
  sitter: Pick<IndependentSitter, "experienceYears" | "experienceYearsPlus">,
): string {
  if (sitter.experienceYearsPlus) return "5+ years";
  if (sitter.experienceYears === 0) return "Less than 1 year";
  return `${sitter.experienceYears} ${sitter.experienceYears === 1 ? "year" : "years"}`;
}

export function capacityLabel(
  sitter: Pick<IndependentSitter, "maxPets" | "maxPetsPlus">,
): string {
  return sitter.maxPetsPlus
    ? "5+ pets"
    : `${sitter.maxPets} ${sitter.maxPets === 1 ? "pet" : "pets"}`;
}

export function exceedsKnownCapacity(
  sitter: Pick<IndependentSitter, "maxPets" | "maxPetsPlus">,
  count: number,
): boolean {
  return !sitter.maxPetsPlus && count > sitter.maxPets;
}
