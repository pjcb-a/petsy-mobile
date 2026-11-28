export type CareService = {
  name: string;
  description: string;
  price: number;
  unit: "visit" | "walk" | "night";
};

export type Sitter = {
  id: string;
  name: string;
  initials: string;
  imageUri?: string | null;
  area: string;
  city: string;
  petTypes: string[];
  careTypes: string[];
  experienceYears: number;
  experienceYearsPlus?: boolean;
  experience: string;
  careApproach: string;
  maxPets: number;
  maxPetsPlus?: boolean;
  longStayNights: number;
  introAvailable: boolean;
  services: CareService[];
};

export function formatPeso(amount: number) {
  return `₱${amount.toLocaleString("en-PH")}`;
}

export function experienceLabel(
  sitter: Pick<Sitter, "experienceYears" | "experienceYearsPlus">,
): string {
  if (sitter.experienceYearsPlus) return "5+ years";
  if (sitter.experienceYears === 0) return "Less than 1 year";
  return `${sitter.experienceYears} ${sitter.experienceYears === 1 ? "year" : "years"}`;
}

export function capacityLabel(
  sitter: Pick<Sitter, "maxPets" | "maxPetsPlus">,
): string {
  return sitter.maxPetsPlus
    ? "5+ pets"
    : `${sitter.maxPets} ${sitter.maxPets === 1 ? "pet" : "pets"}`;
}

export function exceedsKnownCapacity(
  sitter: Pick<Sitter, "maxPets" | "maxPetsPlus">,
  count: number,
): boolean {
  return !sitter.maxPetsPlus && count > sitter.maxPets;
}
