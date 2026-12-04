import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { Screen } from "@/components/ui/Screen";
import { backendConfigurationError, isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";
import { hasMarketplaceIntent, validMarketplaceIntent } from "@/features/roles/marketplaceIntent";

import { AuthForm } from "./AuthForm";
import { AuthBackButton } from "./AuthBackButton";
import { useAuth } from "./AuthStore";
import { safeAuthReturnTo } from "./authDestination";

export function SignInScreen({ initialMode = "signin" }: { initialMode?: "signin" | "signup" }) {
  const [creating, setCreating] = useState(initialMode === "signup");
  const { returnTo, bookingSitterId, inquiryBusinessId } = useLocalSearchParams<{
    returnTo?: string;
    bookingSitterId?: string;
    inquiryBusinessId?: string;
  }>();
  const { user, isReady } = useAuth();
  const next = safeAuthReturnTo(returnTo);
  const intent = validMarketplaceIntent({ bookingSitterId, inquiryBusinessId });
  const roleRoute = { pathname: "/choose-role" as const, params: intent };
  const destination = hasMarketplaceIntent(intent) ? roleRoute : next ?? "/";

  if (!isBackendConfigured) return <Screen><Text accessibilityRole="alert" style={styles.error}>{backendConfigurationError}</Text></Screen>;
  if (isReady && user) return <Redirect href={creating ? roleRoute : destination} />;

  return <Screen>
    <View style={styles.shell}>
      <AuthBackButton fallback={creating ? "/sign-in" : "/"} label={creating ? "Back to sign in" : "Back to Petsy"} useHistory={!next && !hasMarketplaceIntent(intent)} />
      <View style={styles.card}><PetsyLogo variant="primary" showWordmark /><AuthForm initialMode={initialMode} intent={intent} onModeChange={setCreating} onAuthenticated={(createdAccount) => router.replace(createdAccount ? roleRoute : destination)} /><Text style={styles.note}>Explore sitter and business listings without an account.</Text><Pressable accessibilityRole="button" onPress={() => router.replace("/")} style={styles.browse}><Text style={styles.browseText}>Continue as a visitor</Text></Pressable></View>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  shell: { width: "100%", maxWidth: 520, alignSelf: "center", paddingTop: spacing.xl },
  card: { marginTop: spacing.xl, padding: spacing.xl, gap: spacing.xl, borderRadius: radius.modal, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  note: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  browse: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  browseText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  error: { color: colors.error, fontFamily: fontFamily.regular },
});
