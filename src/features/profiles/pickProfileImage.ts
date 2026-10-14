import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

export async function pickProfileImage(folder: string): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    quality: 0.6,
    base64: Platform.OS === "web",
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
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
