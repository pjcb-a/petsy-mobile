import { removeStorageImages, signedStorageImageUrl, uploadStorageImage } from "@/lib/storageImages";

import type { BusinessProfile, BusinessService } from "./model";

const BUCKET = "petsy-business-images";

export const uploadBusinessImage = (accountId: string, uri: string) => uploadStorageImage(BUCKET, accountId, uri);
export const removeBusinessImages = (paths: string[]) => removeStorageImages(BUCKET, paths);

async function resolveServiceImages(service: BusinessService): Promise<BusinessService> {
  return {
    ...service,
    imageUris: await Promise.all((service.imagePaths ?? []).map((path) => signedStorageImageUrl(BUCKET, path))),
  };
}

export async function resolveBusinessImages(business: BusinessProfile | null): Promise<BusinessProfile | null> {
  if (!business) return null;
  return {
    ...business,
    imageUris: await Promise.all((business.imagePaths ?? []).map((path) => signedStorageImageUrl(BUCKET, path))),
    services: await Promise.all(business.services.map(resolveServiceImages)),
  };
}
