import { isValidIsoDate, todayIso } from "@/features/availability/dates";

export function formatPetAge(
  birthday: string,
  asOf = todayIso(),
): string | null {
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

  if (fullMonths < 1) return "Less than 1 month";
  if (fullMonths < 12)
    return `${fullMonths} ${fullMonths === 1 ? "month" : "months"}`;
  const years = Math.floor(fullMonths / 12);
  return `${years} ${years === 1 ? "year" : "years"}`;
}
