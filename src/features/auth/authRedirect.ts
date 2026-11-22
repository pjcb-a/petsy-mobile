import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { Platform } from "react-native";

import { hasMarketplaceIntent, validMarketplaceIntent, type MarketplaceIntent } from "@/features/roles/marketplaceIntent";

const PENDING_INTENT_KEY = "@petsy/pending-auth-intent/v1";
const INTENT_LIFETIME_MS = 24 * 60 * 60 * 1000;

export async function rememberAuthIntent(intent: MarketplaceIntent) {
  const safeIntent = validMarketplaceIntent(intent);
  if (!hasMarketplaceIntent(safeIntent)) return;
  await AsyncStorage.setItem(PENDING_INTENT_KEY, JSON.stringify({ intent: safeIntent, savedAt: Date.now() }));
}

export async function clearAuthIntent() {
  await AsyncStorage.removeItem(PENDING_INTENT_KEY);
}

export async function consumeAuthIntent(): Promise<MarketplaceIntent> {
  const stored = await AsyncStorage.getItem(PENDING_INTENT_KEY);
  await clearAuthIntent();
  if (!stored) return {};
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || !("savedAt" in parsed) || !("intent" in parsed) ||
        typeof parsed.savedAt !== "number" || Date.now() - parsed.savedAt > INTENT_LIFETIME_MS ||
        Date.now() < parsed.savedAt || !parsed.intent || typeof parsed.intent !== "object") return {};
    return validMarketplaceIntent(parsed.intent as MarketplaceIntent);
  } catch { return {}; }
}

export function getAuthRedirectUrl(): string {
  const configuredCallback = process.env.EXPO_PUBLIC_AUTH_CALLBACK_URL?.trim();
  if (configuredCallback) return configuredCallback.replace(/\/$/, "");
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
