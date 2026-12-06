import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { LoadingState } from "@/components/ui/LoadingState";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { MotionReveal } from "@/components/ui/MotionReveal";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily, radius, spacing } from "@/styles/global";
import type { MarketplaceIntent } from "@/features/roles/marketplaceIntent";

import { useAuth, type RegistrationKind, type SitterClassification } from "./AuthStore";
import { clearAuthIntent, rememberAuthIntent } from "./authRedirect";

export function AuthForm({ initialMode = "signin", onAuthenticated, onModeChange, intent, registrationKind }: {
  initialMode?: "signin" | "signup";
  onAuthenticated: (createdAccount: boolean) => void;
  onModeChange?: (creating: boolean) => void;
  intent?: MarketplaceIntent;
  registrationKind?: RegistrationKind;
}) {
  const { isReady, error: sessionError, signIn, signUp } = useAuth();
  const [creating, setCreating] = useState(initialMode === "signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [providerType, setProviderType] = useState<SitterClassification | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; kind: "success" | "error" } | null>(null);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (creating) {
        await clearAuthIntent().catch(() => undefined);
        if (intent) await rememberAuthIntent(intent).catch(() => undefined);
        const signedIn = await signUp(email.trim(), password, name, registrationKind, providerType ?? undefined);
        if (signedIn) { await clearAuthIntent().catch(() => undefined); onAuthenticated(true); }
        else setFeedback({ text: "If this email is new, check your confirmation message, then sign in. An existing account keeps its assigned role; use account support for role questions.", kind: "success" });
      } else {
        await signIn(email.trim(), password);
        await clearAuthIntent().catch(() => undefined);
        onAuthenticated(false);
      }
    } catch (cause) {
      if (creating) await clearAuthIntent().catch(() => undefined);
      setFeedback({ text: cause instanceof Error ? cause.message : "Could not continue. Try again.", kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  return <View style={styles.form}>
    <View style={styles.tabs}>
      <MotionPressable accessibilityRole="button" accessibilityState={{ selected: !creating }} onPress={() => { setCreating(false); onModeChange?.(false); setFeedback(null); }} style={[styles.tab, !creating && styles.activeTab]}><Text style={[styles.tabText, !creating && styles.activeTabText]}>Sign in</Text></MotionPressable>
      <MotionPressable accessibilityRole="button" accessibilityState={{ selected: creating }} onPress={() => { setCreating(true); onModeChange?.(true); setFeedback(null); }} style={[styles.tab, creating && styles.activeTab]}><Text style={[styles.tabText, creating && styles.activeTabText]}>Create account</Text></MotionPressable>
    </View>
    <Text style={styles.title}>{creating ? registrationKind === "pet_sitter" ? "Create a Pet Sitter account" : registrationKind ? "Create a Pet Business account" : "Create your Petsy account" : "Welcome back"}</Text>
    <Text style={styles.help}>{creating ? registrationKind === "pet_sitter" ? "Choose your provider type, verify your email, then complete an application for Admin review." : registrationKind ? "Register your business directly, then complete an application for Admin review." : "Create a Pet Owner account to request care and explore services." : "Sign in to continue your request or open your workspace."}</Text>
    {!isReady ? <LoadingState label="Checking your session…" compact /> : null}
    {sessionError ? <Text accessibilityRole="alert" style={styles.error}>{sessionError}</Text> : null}
    <View style={styles.fields}>
      {creating && registrationKind === "pet_sitter" ? <View style={styles.field}>
        <Text style={styles.label}>Provider type</Text>
        <View style={styles.providerTypes}>
          {(["independent", "organization"] as const).map((type) => <MotionPressable key={type} accessibilityRole="button"
            accessibilityState={{ selected: providerType === type }} onPress={() => setProviderType(type)}
            style={[styles.providerType, providerType === type && styles.providerTypeSelected]}>
            <Text style={styles.label}>{type === "independent" ? "Independent Pet Sitter" : "Pet Sitting Organization"}</Text>
          </MotionPressable>)}
        </View>
      </View> : null}
      {creating ? <View style={styles.field}><Text style={styles.label}>Your name</Text><TextInput accessibilityLabel="Your name" autoComplete="name" onChangeText={setName} placeholder="Your full name" placeholderTextColor={colors.textMuted} style={styles.input} value={name} /></View> : null}
      <View style={styles.field}><Text style={styles.label}>Email</Text><TextInput accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={colors.textMuted} style={styles.input} value={email} /></View>
      <View style={styles.field}><Text style={styles.label}>Password</Text><TextInput accessibilityLabel="Password" autoComplete={creating ? "new-password" : "current-password"} onChangeText={setPassword} placeholder="Enter your password" placeholderTextColor={colors.textMuted} secureTextEntry style={styles.input} value={password} /></View>
      {feedback ? <MotionReveal style={[styles.feedback, feedback.kind === "success" ? styles.successFeedback : styles.errorFeedback]}><Ionicons name={feedback.kind === "success" ? "mail-outline" : "alert-circle-outline"} size={20} color={feedback.kind === "success" ? colors.success : colors.error} /><Text accessibilityRole="alert" style={[styles.feedbackText, feedback.kind === "success" ? styles.successText : styles.errorText]}>{feedback.text}</Text></MotionReveal> : null}
      <PrimaryButton busy={busy} disabled={!isReady || !email.trim() || !password || (creating && (name.trim().length < 2 || name.trim().length > 80 || registrationKind === "pet_sitter" && !providerType))} label={busy ? "Please wait…" : creating ? "Create account" : "Sign in"} onPress={() => { void submit(); }} />
    </View>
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
  providerTypes: { gap: spacing.sm },
  providerType: { minHeight: 48, paddingHorizontal: spacing.md, justifyContent: "center", borderWidth: 1,
    borderColor: colors.borderStrong, borderRadius: radius.input, backgroundColor: colors.surface },
  providerTypeSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  input: { minHeight: 50, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, color: colors.text, backgroundColor: colors.surface, fontFamily: fontFamily.regular },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
  feedback: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, padding: spacing.md, borderRadius: radius.input },
  successFeedback: { backgroundColor: colors.successSoft },
  errorFeedback: { backgroundColor: colors.errorSoft },
  feedbackText: { flex: 1, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  successText: { color: colors.success },
  errorText: { color: colors.error },
});
