import { Redirect, router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { BrandMark } from "@/components/branding/BrandMark";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { backendConfigurationError, isBackendConfigured, isBackendRequested } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useAuth } from "./AuthStore";

export function SignInScreen() {
  const { user, isReady, error: sessionError, signIn, signUp } = useAuth();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!isBackendRequested) return <Redirect href="/choose-role" />;
  if (!isBackendConfigured) return <Screen><BrandMark /><Text accessibilityRole="alert" style={styles.error}>{backendConfigurationError}</Text></Screen>;
  if (user) return <Redirect href="/choose-role" />;

  async function submit() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      if (creating) {
        const signedIn = await signUp(email.trim(), password);
        setMessage(signedIn ? null : "Check your email to confirm your account, then sign in.");
        if (signedIn) router.replace("/choose-role");
      } else {
        await signIn(email.trim(), password);
        router.replace("/choose-role");
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not continue. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BrandMark />
      <Text style={styles.title}>{creating ? "Create your account" : "Sign in to Petsy"}</Text>
      <Text style={styles.help}>Use the same account to open your profile on another device.</Text>
      {!isReady ? <ActivityIndicator color={colors.primary} /> : null}
      {sessionError || backendConfigurationError ? (
        <Text accessibilityRole="alert" style={styles.error}>{sessionError ?? backendConfigurationError}</Text>
      ) : null}
      <View style={styles.fields}>
        <TextInput accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" onChangeText={setEmail} placeholder="Email address" placeholderTextColor={colors.textMuted} style={styles.input} value={email} />
        <TextInput accessibilityLabel="Password" autoComplete={creating ? "new-password" : "current-password"} onChangeText={setPassword} placeholder="Password" placeholderTextColor={colors.textMuted} secureTextEntry style={styles.input} value={password} />
        {message ? <Text accessibilityRole="alert" style={styles.error}>{message}</Text> : null}
        <PrimaryButton disabled={busy || !isReady || !email.trim() || !password} label={busy ? "Please wait…" : creating ? "Create account" : "Sign in"} onPress={() => { void submit(); }} />
      </View>
      <Pressable accessibilityRole="button" onPress={() => { setCreating((current) => !current); setMessage(null); }} style={styles.switch}>
        <Text style={styles.switchText}>{creating ? "Already have an account? Sign in" : "New to Petsy? Create an account"}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 30, marginTop: spacing.xxl },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: spacing.sm },
  fields: { gap: spacing.md, marginTop: spacing.xxl },
  input: { minHeight: 50, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, color: colors.text, backgroundColor: colors.surface, fontFamily: fontFamily.regular },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
  switch: { minHeight: 44, justifyContent: "center", marginTop: spacing.lg },
  switchText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
});
