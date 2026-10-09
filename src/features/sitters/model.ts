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
  area: string;
  city: string;
  petTypes: string[];
  careTypes: string[];
  experienceYears: number;
  experience: string;
  careApproach: string;
  maxPets: number;
  longStayNights: number;
  introAvailable: boolean;
  services: CareService[];
};

export function formatPeso(amount: number) {
  return `₱${amount.toLocaleString("en-PH")}`;
}
