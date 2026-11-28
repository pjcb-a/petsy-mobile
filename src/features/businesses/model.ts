import {
  isBusinessServiceCategory,
  type BusinessServiceCategory,
} from "./serviceCategories";

export type BusinessService = {
  id: string;
  name: string;
  category?: BusinessServiceCategory;
  description: string;
  imageUris: string[];
  imagePaths?: string[] | null;
};

export type BusinessProfileInput = {
  name: string;
  description: string;
  address: string;
  logoUri?: string | null;
  logoPath?: string | null;
  imageUris: string[];
  imagePaths?: string[] | null;
  services: BusinessService[];
};

export type BusinessProfile = BusinessProfileInput & {
  id: string;
  ownerAccountId: string;
};

export function isBusinessProfile(value: unknown): value is BusinessProfile {
  if (!value || typeof value !== "object") return false;
  const business = value as Record<string, unknown>;
  if (typeof business.id !== "string" || !business.id ||
      typeof business.ownerAccountId !== "string" || !business.ownerAccountId ||
      typeof business.name !== "string" || business.name.trim().length < 2 || business.name.length > 80 ||
      typeof business.description !== "string" || business.description.trim().length < 10 || business.description.length > 500 ||
      typeof business.address !== "string" || business.address.trim().length < 5 || business.address.length > 200 ||
      (business.logoUri !== undefined && business.logoUri !== null && typeof business.logoUri !== "string") ||
      (business.logoPath !== undefined && business.logoPath !== null && typeof business.logoPath !== "string") ||
      !isImages(business.imageUris) || !isImagePaths(business.imagePaths) || !Array.isArray(business.services) ||
      business.services.length < 1 || business.services.length > 10) return false;
  const serviceIds = new Set<string>();
  for (const value of business.services) {
    if (!value || typeof value !== "object") return false;
    const service = value as Record<string, unknown>;
    if (typeof service.id !== "string" || !service.id || serviceIds.has(service.id) ||
        typeof service.name !== "string" || service.name.trim().length < 2 || service.name.length > 80 ||
        (service.category !== undefined && !isBusinessServiceCategory(service.category)) ||
        typeof service.description !== "string" || service.description.trim().length < 5 || service.description.length > 250 ||
        !isImages(service.imageUris) || !isImagePaths(service.imagePaths)) return false;
    serviceIds.add(service.id);
  }
  return true;
}

function isImages(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 8 && value.every((uri) => typeof uri === "string" && uri.length > 0);
}

function isImagePaths(value: unknown): value is string[] | null | undefined {
  return value === undefined || value === null ||
    (Array.isArray(value) && value.length <= 8 && value.every((path) => typeof path === "string"));
}

export function hasCompleteBusinessProfile(value: BusinessProfile | null): boolean {
  return isBusinessProfile(value);
}
