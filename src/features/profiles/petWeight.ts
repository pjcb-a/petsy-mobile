import type { PetType } from "./petOptions";

export const PET_SIZE_CATEGORIES = ["Small", "Medium", "Large", "XL/Giant"] as const;
export type PetSizeCategory = typeof PET_SIZE_CATEGORIES[number];

export function petSizeCategoryForWeight(weightKg: number | null | undefined): PetSizeCategory | null {
  if (!isValidWeightKg(weightKg)) return null;
  if (weightKg <= 10) return "Small";
  if (weightKg <= 26) return "Medium";
  if (weightKg <= 45) return "Large";
  return "XL/Giant";
}

export type PetSizeBand = { label: string; minExclusive: number; maxInclusive: number | null };
export type ProviderSizePolicy = { petType: PetType; bands: readonly PetSizeBand[] };

// Approved continuous dog boundaries. A provider must explicitly use this policy.
export const DOG_WEIGHT_BANDS: readonly PetSizeBand[] = [
  { label: "Small", minExclusive: 0, maxInclusive: 10 },
  { label: "Medium", minExclusive: 10, maxInclusive: 26 },
  { label: "Large", minExclusive: 26, maxInclusive: 45 },
  { label: "XL/Giant", minExclusive: 45, maxInclusive: null },
];

export function isValidWeightKg(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function parseWeightKgInput(input: string): { valid: boolean; weightKg: number | null } {
  const value = input.trim();
  if (!value) return { valid: true, weightKg: null };
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return { valid: false, weightKg: null };
  const weightKg = Number(value);
  return isValidWeightKg(weightKg)
    ? { valid: true, weightKg } : { valid: false, weightKg: null };
}

export function classifyPetSize(
  petType: PetType | undefined,
  weightKg: number | null | undefined,
  policy: ProviderSizePolicy | null | undefined,
): string | null {
  if (!policy || petType !== policy.petType || !isValidWeightKg(weightKg)) return null;
  return policy.bands.find((band) => weightKg > band.minExclusive &&
    (band.maxInclusive === null || weightKg <= band.maxInclusive))?.label ?? null;
}
