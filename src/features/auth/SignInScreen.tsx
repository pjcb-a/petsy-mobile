import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { BrandMark } from "@/components/branding/BrandMark";
import { Screen } from "@/components/ui/Screen";
import { backendConfigurationError, isBackendConfigured, isBackendRequested } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { AuthForm } from "./AuthForm";
import { useAuth } from "./AuthStore";

export function SignInScreen({ initialMode = "signin" }: { initialMode?: "signin" | "signup" }) {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { user } = useAuth();
  const next = returnTo === "/sitters" ? returnTo : undefined;
  const roleRoute = { pathname: "/choose-role" as const, params: next ? { returnTo: next } : {} };

  if (!isBackendRequested) return <Redirect href="/choose-role" />;
  if (!isBackendConfigured) return <Screen><Text accessibilityRole="alert" style={styles.error}>{backendConfigurationError}</Text></Screen>;
  if (user) return <Redirect href={roleRoute} />;

  return <Screen>
    <View style={styles.shell}>
      <Pressable accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace("/")} style={styles.back}><Ionicons name="arrow-back" size={18} color={colors.primary} /><Text style={styles.backText}>Back to Petsy</Text></Pressable>
      <View style={styles.card}><BrandMark /><AuthForm initialMode={initialMode} onAuthenticated={() => router.replace(roleRoute)} /><Text style={styles.note}>Explore sitter and business previews without an account.</Text><Pressable accessibilityRole="button" onPress={() => router.replace("/browse")} style={styles.browse}><Text style={styles.browseText}>Continue as a visitor</Text></Pressable></View>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  shell: { width: "100%", maxWidth: 520, alignSelf: "center", paddingTop: spacing.xl },
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  card: { marginTop: spacing.xl, padding: spacing.xl, gap: spacing.xl, borderRadius: radius.modal, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  note: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  browse: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  browseText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  error: { color: colors.error, fontFamily: fontFamily.regular },
});
