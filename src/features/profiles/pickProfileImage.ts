import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

export async function pickProfileImage(folder: string, allowsEditing = true): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing,
    quality: 0.6,
    base64: Platform.OS === "web",
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  if (asset.mimeType && !["image/jpeg", "image/png", "image/webp", "image/heic"].includes(asset.mimeType))
    throw new Error("Choose a JPEG, PNG, WebP, or HEIC photo.");
  if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024)
    throw new Error("Choose a photo smaller than 5 MB.");
  if (Platform.OS === "web") {
    if (!asset.base64) throw new Error("Missing image data");
    return `data:image/jpeg;base64,${asset.base64}`;
  }
  const photos = new Directory(Paths.document, folder);
  photos.create({ idempotent: true });
  const extension =
    asset.mimeType === "image/png"
      ? "png"
      : asset.mimeType === "image/webp"
        ? "webp"
        : asset.mimeType === "image/heic"
          ? "heic"
          : "jpg";
  const destination = new File(
    photos,
    `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`,
  );
  await new File(asset.uri).copy(destination);
  return destination.uri;
}
