import { removeStorageImages, signedStorageImageUrl, uploadStorageImage } from "@/lib/storageImages";
import { signedProviderProfileImageUrl } from "@/features/profiles/providerProfileImageStorage";

import type { BusinessProfile, BusinessService } from "./model";

const BUCKET = "petsy-business-images";

export const uploadBusinessImage = (accountId: string, uri: string) => uploadStorageImage(BUCKET, accountId, uri);
export const removeBusinessImages = (paths: string[]) => removeStorageImages(BUCKET, paths);

export async function resolveBusinessLogo(business: BusinessProfile): Promise<BusinessProfile> {
  if (!business.logoPath) return { ...business, logoUri: null };
  try {
    return { ...business, logoUri: await signedProviderProfileImageUrl(business.logoPath) };
  } catch {
    return { ...business, logoUri: null };
  }
}

async function resolveServiceImages(service: BusinessService): Promise<BusinessService> {
  return {
    ...service,
    imageUris: await Promise.all((service.imagePaths ?? []).map((path) => signedStorageImageUrl(BUCKET, path))),
  };
}

export async function resolveBusinessImages(business: BusinessProfile | null): Promise<BusinessProfile | null> {
  if (!business) return null;
  const withLogo = await resolveBusinessLogo(business);
  return {
    ...withLogo,
    imageUris: await Promise.all((business.imagePaths ?? []).map((path) => signedStorageImageUrl(BUCKET, path))),
    services: await Promise.all(business.services.map(resolveServiceImages)),
  };
}
