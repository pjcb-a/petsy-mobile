import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { Screen } from "@/components/ui/Screen";
import { backendConfigurationError, isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";
import { hasMarketplaceIntent, validMarketplaceIntent } from "@/features/roles/marketplaceIntent";

import { AuthForm } from "./AuthForm";
import { AuthBackButton } from "./AuthBackButton";
import { RequireGuest } from "./RequireGuest";
import { safeAuthReturnTo } from "./authDestination";

export function SignInScreen({ initialMode = "signin", registrationKind }: {
  initialMode?: "signin" | "signup"; registrationKind?: "pet_business_owner";
}) {
  const [creating, setCreating] = useState(initialMode === "signup");
  const { returnTo, bookingSitterId, bookingServiceId, inquiryBusinessId } = useLocalSearchParams<{
    returnTo?: string;
    bookingSitterId?: string;
    bookingServiceId?: string;
    inquiryBusinessId?: string;
  }>();
  const next = safeAuthReturnTo(returnTo);
  const intent = validMarketplaceIntent({ bookingSitterId, bookingServiceId, inquiryBusinessId });
  const roleRoute = { pathname: "/choose-role" as const, params: intent };
  const destination = registrationKind || hasMarketplaceIntent(intent) ? roleRoute : next ?? "/";

  if (!isBackendConfigured) return <Screen><Text accessibilityRole="alert" style={styles.error}>{backendConfigurationError}</Text></Screen>;

  return <RequireGuest authenticatedHref={creating && registrationKind ? "/providers/application" as Href : creating ? roleRoute : destination}><Screen>
    <View style={styles.shell}>
      <AuthBackButton fallback={creating ? "/sign-in" : "/"} label={creating ? "Back to sign in" : "Back to Petsy"} useHistory={!next && !hasMarketplaceIntent(intent)} />
      <View style={styles.card}><PetsyLogo variant="primary" showWordmark /><AuthForm initialMode={initialMode} intent={intent} registrationKind={registrationKind} onModeChange={setCreating} onAuthenticated={(createdAccount) => router.replace(createdAccount && registrationKind ? "/providers/application" as Href : createdAccount ? roleRoute : destination)} /><Text style={styles.note}>Explore sitter and business listings without an account.</Text>{!registrationKind ? <Pressable accessibilityRole="link" onPress={() => router.push("/providers" as Href)} style={styles.browse}><Text style={styles.browseText}>Register as a provider</Text></Pressable> : null}<Pressable accessibilityRole="button" onPress={() => router.replace("/")} style={styles.browse}><Text style={styles.browseText}>Continue as a visitor</Text></Pressable></View>
    </View>
  </Screen></RequireGuest>;
}

const styles = StyleSheet.create({
  shell: { width: "100%", maxWidth: 520, alignSelf: "center", paddingTop: spacing.xl },
  card: { marginTop: spacing.xl, padding: spacing.xl, gap: spacing.xl, borderRadius: radius.modal, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  note: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  browse: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  browseText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  error: { color: colors.error, fontFamily: fontFamily.regular },
});
