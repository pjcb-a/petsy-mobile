import { removeStorageImages, signedStorageImageUrl, uploadStorageImage } from "@/lib/storageImages";

const BUCKET = "petsy-pet-photos";

export const uploadPetPhoto = (accountId: string, uri: string) => uploadStorageImage(BUCKET, accountId, uri);
export const signedPetPhotoUrl = (path: string) => signedStorageImageUrl(BUCKET, path);
export const removePetPhotos = (paths: string[]) => removeStorageImages(BUCKET, paths);
