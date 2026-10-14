import type { BusinessProfile } from "./model";
import {
  BUSINESS_SERVICE_CATEGORIES,
  categoryLabel,
  serviceCategory,
  type BusinessServiceCategory,
} from "./serviceCategories";

export function suggestBusinessCategories(query: string) {
  const term = query.trim().toLowerCase();
  return BUSINESS_SERVICE_CATEGORIES.filter((option) =>
    option.label.toLowerCase().includes(term),
  );
}

export function filterBusinesses(
  businesses: BusinessProfile[],
  query: string,
  selectedCategory: BusinessServiceCategory | null,
): BusinessProfile[] {
  const term = query.trim().toLowerCase();
  const seen = new Set<string>();
  return businesses.filter((business) => {
    const matches = selectedCategory
      ? business.services.some(
          (service) => serviceCategory(service) === selectedCategory,
        )
      : !term ||
        business.name.toLowerCase().includes(term) ||
        business.services.some((service) => {
          const category = serviceCategory(service);
          return category && categoryLabel(category).toLowerCase().includes(term);
        });
    if (!matches) return false;

    if (seen.has(business.id)) return false;
    seen.add(business.id);
    return true;
  });
}
