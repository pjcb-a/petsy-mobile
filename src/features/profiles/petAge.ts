import { isValidIsoDate, todayIso } from "@/features/availability/dates";

export const PET_AGE_RANGES = [
  "Less than 6 months",
  "6 months to under 2 years",
  "2 years to under 6 years",
  "6 years to under 12 years",
  "12 years and above",
] as const;

export type PetAgeRange = (typeof PET_AGE_RANGES)[number];

export function isPetAgeRange(value: unknown): value is PetAgeRange {
  return PET_AGE_RANGES.some((range) => range === value);
}

export function ageRangeFromBirthday(
  birthday: string,
  asOf = todayIso(),
): PetAgeRange | null {
  if (!isValidIsoDate(birthday) || !isValidIsoDate(asOf) || birthday > asOf)
    return null;

  const [birthYear, birthMonth, birthDay] = birthday.split("-").map(Number);
  const [year, month, day] = asOf.split("-").map(Number);
  let fullMonths = (year - birthYear) * 12 + month - birthMonth;
  const anniversaryDay = Math.min(
    birthDay,
    new Date(year, month, 0, 12).getDate(),
  );
  if (day < anniversaryDay) fullMonths--;

  if (fullMonths < 6) return PET_AGE_RANGES[0];
  if (fullMonths < 24) return PET_AGE_RANGES[1];
  if (fullMonths < 72) return PET_AGE_RANGES[2];
  if (fullMonths < 144) return PET_AGE_RANGES[3];
  return PET_AGE_RANGES[4];
}

export function petAgeRange(
  pet: { ageRange?: PetAgeRange | null; birthday: string },
  asOf = todayIso(),
): PetAgeRange | null {
  return pet.ageRange === undefined
    ? ageRangeFromBirthday(pet.birthday, asOf)
    : pet.ageRange;
}
