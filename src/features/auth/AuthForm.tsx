import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { isBackendRequested } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useAuth } from "./AuthStore";

export function AuthForm({ initialMode = "signin", onAuthenticated }: {
  initialMode?: "signin" | "signup";
  onAuthenticated: () => void;
}) {
  const { isReady, error: sessionError, signIn, signUp } = useAuth();
  const [creating, setCreating] = useState(initialMode === "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      if (creating) {
        const signedIn = await signUp(email.trim(), password);
        if (signedIn) onAuthenticated();
        else setMessage("Check your email to confirm your account, then sign in.");
      } else {
        await signIn(email.trim(), password);
        onAuthenticated();
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not continue. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <View style={styles.form}>
    <View style={styles.tabs}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: !creating }} onPress={() => { setCreating(false); setMessage(null); }} style={[styles.tab, !creating && styles.activeTab]}><Text style={[styles.tabText, !creating && styles.activeTabText]}>Sign in</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: creating }} onPress={() => { setCreating(true); setMessage(null); }} style={[styles.tab, creating && styles.activeTab]}><Text style={[styles.tabText, creating && styles.activeTabText]}>Create account</Text></Pressable>
    </View>
    <Text style={styles.title}>{creating ? "Create your Petsy account" : "Welcome back"}</Text>
    <Text style={styles.help}>{isBackendRequested
      ? creating ? "Join Petsy, then choose how you’ll use the app." : "Sign in to continue to your Petsy role."
      : "This preview uses a demo account. Continue to choose your role; no account or password is needed."}</Text>
    {isBackendRequested && !isReady ? <ActivityIndicator color={colors.primary} /> : null}
    {isBackendRequested && sessionError ? <Text accessibilityRole="alert" style={styles.error}>{sessionError}</Text> : null}
    {isBackendRequested ? <View style={styles.fields}>
      <View style={styles.field}><Text style={styles.label}>Email</Text><TextInput accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={colors.textMuted} style={styles.input} value={email} /></View>
      <View style={styles.field}><Text style={styles.label}>Password</Text><TextInput accessibilityLabel="Password" autoComplete={creating ? "new-password" : "current-password"} onChangeText={setPassword} placeholder="Enter your password" placeholderTextColor={colors.textMuted} secureTextEntry style={styles.input} value={password} /></View>
      {message ? <Text accessibilityRole="alert" style={styles.error}>{message}</Text> : null}
      <PrimaryButton disabled={busy || !isReady || !email.trim() || !password} label={busy ? "Please wait…" : creating ? "Create account" : "Sign in"} onPress={() => { void submit(); }} />
    </View> : <PrimaryButton label="Continue in demo" onPress={onAuthenticated} />}
  </View>;
}

const styles = StyleSheet.create({
  form: { width: "100%", gap: spacing.md },
  tabs: { flexDirection: "row", backgroundColor: colors.surfaceMuted, padding: spacing.xs, borderRadius: radius.pill },
  tab: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.pill },
  activeTab: { backgroundColor: colors.surface },
  tabText: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 13 },
  activeTabText: { color: colors.primary },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28, marginTop: spacing.sm },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  fields: { gap: spacing.md, marginTop: spacing.sm },
  field: { gap: spacing.sm },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  input: { minHeight: 50, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, color: colors.text, backgroundColor: colors.surface, fontFamily: fontFamily.regular },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
