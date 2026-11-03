import { File } from "expo-file-system";
import { Platform } from "react-native";

import { getSupabase } from "./supabase";

const MAX_BYTES = 5 * 1024 * 1024;
const SIGNED_URL_SECONDS = 24 * 60 * 60;
const mimeByExtension: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

function imageExtension(uri: string): string {
  if (uri.startsWith("data:image/jpeg;base64,")) return "jpg";
  const extension = /\.([a-z]+)(?:\?|$)/i.exec(uri)?.[1]?.toLowerCase();
  if (!extension || !mimeByExtension[extension])
    throw new Error("Choose a JPEG, PNG, WebP, or HEIC photo.");
  return extension === "jpeg" ? "jpg" : extension;
}

export async function uploadStorageImage(bucket: string, accountId: string, uri: string): Promise<string> {
  if (!uri.startsWith("data:image/jpeg;base64,") && !uri.startsWith("file://"))
    throw new Error("Choose a photo from this device before saving.");
  const extension = imageExtension(uri);
  let bytes: ArrayBuffer;
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    bytes = await response.arrayBuffer();
  } else {
    const file = new File(uri);
    if (!file.exists) throw new Error("This photo is no longer on the device. Choose it again.");
    if (file.size > MAX_BYTES) throw new Error("Choose a photo smaller than 5 MB.");
    bytes = await file.arrayBuffer();
  }
  if (!bytes.byteLength || bytes.byteLength > MAX_BYTES)
    throw new Error("Choose a photo smaller than 5 MB.");
  const path = `${accountId}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}.${extension}`;
  const { error } = await getSupabase().storage.from(bucket).upload(path, bytes, {
    contentType: mimeByExtension[extension],
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw new Error(`Photo upload failed: ${error.message}`);
  return path;
}

export async function signedStorageImageUrl(bucket: string, path: string): Promise<string> {
  const { data, error } = await getSupabase().storage.from(bucket).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) throw new Error("Photos could not be loaded. Please try again.");
  return data.signedUrl;
}

export async function removeStorageImages(bucket: string, paths: string[]): Promise<boolean> {
  if (!paths.length) return true;
  const { error } = await getSupabase().storage.from(bucket).remove(paths);
  return !error;
}
