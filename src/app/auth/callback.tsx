import Ionicons from "@expo/vector-icons/Ionicons";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthStore";
import { AuthBackButton } from "@/features/auth/AuthBackButton";
import { consumeAuthIntent } from "@/features/auth/authRedirect";
import { hasMarketplaceIntent } from "@/features/roles/marketplaceIntent";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export default function AuthCallbackRoute() {
  const { handleAuthCallback } = useAuth();
  const [error, setError] = useState<string | null>(null);

  async function returnToSignIn() {
    const intent = await consumeAuthIntent().catch(() => ({}));
    router.replace(hasMarketplaceIntent(intent) ? { pathname: "/sign-in", params: intent } : "/sign-in");
  }

  useEffect(() => {
    let active = true;
    let handled = false;
    const handleUrl = async (url: string) => {
      if (handled) return;
      handled = true;
      try {
        await handleAuthCallback(url);
        const intent = await consumeAuthIntent().catch(() => ({}));
        if (active) router.replace(hasMarketplaceIntent(intent) ? { pathname: "/choose-role", params: intent } : "/choose-role");
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not confirm your account.");
      }
    };

    void Linking.getInitialURL().then((url) => {
      if (url) void handleUrl(url);
      else if (active) setError("The confirmation link did not return to Petsy.");
    });
    const subscription = Linking.addEventListener("url", ({ url }) => { void handleUrl(url); });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [handleAuthCallback]);

  return <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
    <View style={styles.back}><AuthBackButton fallback="/sign-in" label="Back to sign in" useHistory={false} /></View>
    <View style={styles.card}>
      <PetsyLogo variant="primary" showWordmark />
      <View style={[styles.statusIcon, error && styles.errorIcon]}>
        {error ? <Ionicons name="alert-circle-outline" size={28} color={colors.error} /> : <ActivityIndicator color={colors.primary} />}
      </View>
      <Text accessibilityRole="header" style={styles.title}>{error ? "Confirmation needs another try" : "Confirming your account"}</Text>
      <Text accessibilityRole={error ? "alert" : undefined} style={styles.description}>{error ?? "Please wait while Petsy verifies your email link."}</Text>
      {error ? <View style={styles.action}><PrimaryButton label="Back to sign in" onPress={() => { void returnToSignIn(); }} /></View> : null}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, backgroundColor: colors.background },
  back: { position: "absolute", top: spacing.xl, left: spacing.xl },
  card: { width: "100%", maxWidth: 480, alignItems: "center", padding: spacing.xxl, gap: spacing.md, borderRadius: radius.modal, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  statusIcon: { width: 60, height: 60, alignItems: "center", justifyContent: "center", marginTop: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  errorIcon: { backgroundColor: colors.errorSoft },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 24, lineHeight: 30, textAlign: "center" },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, textAlign: "center" },
  action: { width: "100%", marginTop: spacing.sm },
});
