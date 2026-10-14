export const BUSINESS_SERVICE_CATEGORIES = [
  { id: "pet-supplies-retail", label: "Pet Supplies and Retail" },
  { id: "veterinary-healthcare", label: "Veterinary and Healthcare" },
  { id: "grooming-hygiene", label: "Grooming and Hygiene" },
  { id: "boarding-daycare", label: "Boarding and Daycare" },
  { id: "training-behavior", label: "Training and Behavior" },
  { id: "breeding-adoption", label: "Breeding and Adoption" },
  { id: "other-pet-services", label: "Other Pet Services" },
] as const;

export type BusinessServiceCategory =
  (typeof BUSINESS_SERVICE_CATEGORIES)[number]["id"];

export function isBusinessServiceCategory(
  value: unknown,
): value is BusinessServiceCategory {
  return BUSINESS_SERVICE_CATEGORIES.some((category) => category.id === value);
}

export function categoryLabel(category: BusinessServiceCategory): string {
  return BUSINESS_SERVICE_CATEGORIES.find((option) => option.id === category)!
    .label;
}

const LEGACY_SERVICE_CATEGORIES: Record<string, BusinessServiceCategory> = {
  "bath and grooming": "grooming-hygiene",
  "nail care": "grooming-hygiene",
  "puppy basics": "training-behavior",
};

export function inferLegacyServiceCategory(
  name: string,
): BusinessServiceCategory | null {
  const normalized = name.trim().replace(/\s+/g, " ").toLowerCase();
  return (
    BUSINESS_SERVICE_CATEGORIES.find(
      (category) => category.label.toLowerCase() === normalized,
    )?.id ??
    LEGACY_SERVICE_CATEGORIES[normalized] ??
    null
  );
}

export function serviceCategory(service: {
  category?: BusinessServiceCategory;
  name: string;
}): BusinessServiceCategory | null {
  return service.category ?? inferLegacyServiceCategory(service.name);
}

export function assignServiceCategory(
  service: { category?: BusinessServiceCategory; name: string },
  category: BusinessServiceCategory,
): { category: BusinessServiceCategory; name: string } {
  const previousCategory = serviceCategory(service);
  return {
    category,
    name:
      !service.name ||
      (previousCategory && service.name === categoryLabel(previousCategory))
        ? categoryLabel(category)
        : service.name,
  };
}
