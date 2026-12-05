import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAuth } from "@/features/auth/AuthStore";
import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import { hasCompleteSitterProfile, useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { apiRequest } from "@/lib/api";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

type Application = { id: string; application_status: string; submitted_at: string | null };
type OrganizationProfile = { name: string; address: string; description: string };
type ApplicationResponse = { application: Application | null; providerClassification: string | null;
  organizationProfile: OrganizationProfile | null;
  latestReview: { decision: string; reason: string | null; reviewed_at: string } | null };

export function ProviderApplicationScreen() {
  const { signOut } = useAuth();
  const { role, restricted, providerOperational, providerClassification, isReady, retryLoad: refreshRole } = useRole();
  const { sitter, business } = useProfiles();
  const [record, setRecord] = useState<ApplicationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [organization, setOrganization] = useState<OrganizationProfile>({ name: "", address: "", description: "" });
  const provider = role === "sitter" || role === "pet-business";
  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      let next = await apiRequest<ApplicationResponse>("/v1/me/provider-application");
      if (!next.application) {
        await apiRequest("/v1/me/provider-application", { method: "POST" });
        next = await apiRequest<ApplicationResponse>("/v1/me/provider-application");
      }
      setRecord(next);
      if (next.organizationProfile) setOrganization(next.organizationProfile);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load your application."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    if (!isReady || !provider || restricted) return;
    const timer = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(timer);
  }, [isReady, provider, restricted, refresh]);

  async function saveOrganization() {
    setBusy(true); setError(null);
    try {
      await apiRequest("/v1/me/provider-organization", { method: "PUT", body: JSON.stringify(organization) });
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save organization details."); }
    finally { setBusy(false); }
  }
  async function submit() {
    setBusy(true); setError(null);
    try {
      await apiRequest("/v1/me/provider-application/submit", { method: "PUT" });
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not submit the application."); }
    finally { setBusy(false); }
  }
  if (!isReady) return <Screen><ActivityIndicator color={colors.primary} /></Screen>;
  if (restricted || !provider) return <Screen><View style={styles.content}>
    <Text style={styles.title}>Provider application unavailable</Text>
    <Text style={styles.body}>This account cannot acquire another role here. If your account needs a role resolution, use the authorized account support process.</Text>
    <PrimaryButton label="Browse Petsy" onPress={() => router.replace("/")} />
  </View></Screen>;
  const status = record?.application?.application_status ?? "draft";
  const editable = status === "draft" || status === "changes_requested";
  const organizationSitter = role === "sitter" && (providerClassification ?? record?.providerClassification) === "organization";
  const organizationFieldsValid = organization.name.trim().length >= 2 && organization.address.trim().length >= 5 && organization.description.trim().length >= 20;
  const organizationSaved = Boolean(record?.organizationProfile &&
    organization.name === record.organizationProfile.name && organization.address === record.organizationProfile.address &&
    organization.description === record.organizationProfile.description);
  const profileComplete = role === "pet-business" ? hasCompleteBusinessProfile(business)
    : organizationSitter ? organizationFieldsValid && organizationSaved
      : hasCompleteSitterProfile(sitter);
  return <Screen><View style={styles.content}>
    <Pressable accessibilityRole="link" onPress={() => router.push("/")} style={styles.back}><Ionicons name="arrow-back" size={18} color={colors.primary} /><Text style={styles.link}>Explore Petsy</Text></Pressable>
    <Text style={styles.eyebrow}>PROVIDER ONBOARDING</Text>
    <Text style={styles.title}>{role === "sitter" ? "Pet Sitter application" : "Pet Business application"}</Text>
    <Text style={styles.body}>Your provider role is assigned to this account. Your application, verification, and activation are reviewed separately. A saved profile or approved application does not publish your listing by itself.</Text>
    {providerOperational ? <View style={styles.notice}><Text style={styles.body}>Your provider workspace is active.</Text><PrimaryButton label="Open workspace" onPress={() => router.replace(role === "sitter" ? "/sitters/home" : "/business/home")} /></View> : null}
    {loading ? <ActivityIndicator color={colors.primary} /> : null}
    {error ? <View style={styles.notice}><Text accessibilityRole="alert" style={styles.error}>{error}</Text><PrimaryButton label="Try again" onPress={() => { void refresh(); }} /></View> : null}
    {record ? <>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Application status: {status.replaceAll("_", " ")}</Text>
        {record.latestReview?.reason ? <Text style={styles.body}>Admin feedback: {record.latestReview.reason}</Text> : null}
        {status === "submitted" || status === "under_review" ? <Text style={styles.body}>Your details are locked while an Admin reviews them. You will receive an update when a decision is recorded.</Text> : null}
        {status === "approved" ? <Text style={styles.body}>Approved. Verification, operational activation, and launch eligibility must also be completed before public listing or provider operations.</Text> : null}
        {status === "rejected" ? <Text style={styles.body}>This application is closed. Reapplication is not available in the initial V2 lifecycle.</Text> : null}
      </View>
      <Pressable accessibilityRole="button" onPress={() => { void Promise.all([refresh(), refreshRole()]); }} style={styles.back}><Text style={styles.link}>Refresh application and activation status</Text></Pressable>
      {role === "sitter" && !providerClassification && !record.providerClassification ? <Text style={styles.body}>Your provider classification must be assigned through the authorized provisioning process before you can submit.</Text> : null}
      {organizationSitter && editable ? <View style={styles.card}>
        <Text style={styles.cardTitle}>Organization profile</Text>
        <Text style={styles.body}>Describe the organization itself. Individual sitter names, employee lists, prices, and workforce schedules are not requested here.</Text>
        <Field title="Organization name" value={organization.name} onChangeText={(name) => setOrganization((current) => ({ ...current, name }))} />
        <Field title="Organization address" value={organization.address} onChangeText={(address) => setOrganization((current) => ({ ...current, address }))} />
        <Field title="About the organization" value={organization.description} onChangeText={(description) => setOrganization((current) => ({ ...current, description }))} multiline />
        <PrimaryButton label="Save organization details" busy={busy} disabled={busy || !organizationFieldsValid} onPress={() => { void saveOrganization(); }} />
      </View> : null}
      {editable && (role === "pet-business" || (providerClassification ?? record.providerClassification) === "independent") ? <View style={styles.card}>
        <Text style={styles.cardTitle}>{profileComplete ? "Profile ready" : "Complete your profile"}</Text>
        <Text style={styles.body}>{role === "sitter" ? "Add your independent sitter details and availability." : "Add your establishment, location, and services."}</Text>
        <PrimaryButton label={profileComplete ? "Edit profile" : "Set up profile"} onPress={() => router.push("/setup-profile")} />
      </View> : null}
      {editable ? <PrimaryButton label={status === "changes_requested" ? "Resubmit application" : "Submit for Admin review"}
        busy={busy} disabled={busy || !profileComplete || role === "sitter" && !providerClassification && !record.providerClassification}
        onPress={() => { void submit(); }} /> : null}
      <Pressable accessibilityRole="link" onPress={() => router.push("/settings")} style={styles.back}><Text style={styles.link}>Account settings</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => { void signOut().then(() => router.replace("/")); }} style={styles.back}><Text style={styles.link}>Sign out</Text></Pressable>
    </> : null}
  </View></Screen>;
}

function Field({ title, value, onChangeText, multiline = false }: { title: string; value: string;
  onChangeText: (value: string) => void; multiline?: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{title}</Text><TextInput accessibilityLabel={title} value={value}
    onChangeText={onChangeText} multiline={multiline} style={[styles.input, multiline && styles.multiline]} /></View>;
}
const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxxl },
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28 },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  card: { gap: spacing.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  cardTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 17 },
  notice: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.primarySoft },
  field: { gap: spacing.sm }, label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  input: { minHeight: 48, padding: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, color: colors.text, backgroundColor: colors.surface, fontFamily: fontFamily.regular },
  multiline: { minHeight: 100, textAlignVertical: "top" },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
