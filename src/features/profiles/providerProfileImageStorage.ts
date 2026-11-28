import { removeStorageImages, signedStorageImageUrl, uploadStorageImage } from "@/lib/storageImages";

const BUCKET = "petsy-profile-images";

type ImageKind = "sitter" | "business";

export const uploadProviderProfileImage = (kind: ImageKind, accountId: string, uri: string) =>
  uploadStorageImage(BUCKET, `${kind}/${accountId}`, uri);

export const signedProviderProfileImageUrl = (path: string) => signedStorageImageUrl(BUCKET, path);

export const removeProviderProfileImages = (paths: string[]) => removeStorageImages(BUCKET, paths);
