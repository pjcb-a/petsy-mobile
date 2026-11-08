import * as Linking from "expo-linking";
import { Platform } from "react-native";

export function getAuthRedirectUrl(): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.origin}/auth/callback`;
  }
  return Linking.createURL("auth/callback");
}

function decode(value: string): string {
  return decodeURIComponent(value.replace(/\+/g, " "));
}

export function getAuthCallbackParams(url: string): Record<string, string> {
  const [withoutHash, hash = ""] = url.split("#", 2);
  const query = withoutHash.split("?", 2)[1] ?? "";
  return [query, hash].reduce<Record<string, string>>((params, part) => {
    for (const entry of part.split("&")) {
      if (!entry) continue;
      const [key, value = ""] = entry.split("=", 2);
      params[decode(key)] = decode(value);
    }
    return params;
  }, {});
}
