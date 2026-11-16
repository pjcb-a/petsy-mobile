import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/features/auth/AuthStore";
import { colors, fontFamily, spacing } from "@/styles/global";

export default function AuthCallbackRoute() {
  const { handleAuthCallback } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const handleUrl = async (url: string) => {
      try {
        await handleAuthCallback(url);
        if (active) router.replace("/");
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

  return <View style={styles.container}>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : <><ActivityIndicator color={colors.primary} /><Text style={styles.text}>Confirming your Petsy account…</Text></>}
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.md, backgroundColor: colors.background },
  text: { color: colors.text, fontFamily: fontFamily.regular, textAlign: "center" },
  error: { color: colors.error, fontFamily: fontFamily.regular, textAlign: "center" },
});
