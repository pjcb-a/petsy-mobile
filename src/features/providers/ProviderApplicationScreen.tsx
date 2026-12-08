import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAuth } from "@/features/auth/AuthStore";
import { hasCompleteSitterProfile, useProfiles } from "@/features/profiles/ProfileStore";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { pickProfileImage } from "@/features/profiles/pickProfileImage";
import { removeProviderProfileImages, signedProviderProfileImageUrl, uploadProviderProfileImage } from "@/features/profiles/providerProfileImageStorage";
import { useRole } from "@/features/roles/RoleStore";
import { apiRequest } from "@/lib/api";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

type Application = { id: string; application_status: string; submitted_at: string | null };
type OrganizationProfile = { name: string; address: string; description: string;
  representativeName?: string; contactEmail?: string; contactPhone?: string;
  websiteUrl?: string; facebookUrl?: string;
  coverage?: string; petTypes?: string[]; photoPath?: string | null;
  services?: { name: string; description: string }[] };
type ApplicationResponse = { application: Application | null; providerClassification: string | null;
  organizationProfile: OrganizationProfile | null;
  latestReview: { decision: string; reason: string | null; reviewed_at: string } | null };
const SUPPORTED_PET_TYPES = ["Dogs", "Cats", "Other animals"] as const;

function normalizeOrganizationProfile(profile: OrganizationProfile): OrganizationProfile {
  return { ...profile, name: profile.name ?? "", address: profile.address ?? "",
    description: profile.description ?? "", services: Array.isArray(profile.services) ? profile.services : [] };
}

export function ProviderApplicationScreen() {
  const { signOut } = useAuth();
  const { role, restricted, providerOperational, providerClassification, accountId, isReady, retryLoad: refreshRole } = useRole();
  const { sitter, retryLoad: refreshProfiles } = useProfiles();
  const [record, setRecord] = useState<ApplicationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [organization, setOrganization] = useState<OrganizationProfile>({ name: "", address: "", description: "" });
  const [independent, setIndependent] = useState({ name: "", address: "", description: "", contactEmail: "", contactPhone: "", coverage: "" });
  const [independentSaved, setIndependentSaved] = useState(false);
  const [organizationImage, setOrganizationImage] = useState<string | null>(null);
  const [organizationImageChanged, setOrganizationImageChanged] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);
  const provider = role === "sitter";
  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      let next = await apiRequest<ApplicationResponse>("/v1/me/provider-application");
      if (!next.application) {
        await apiRequest("/v1/me/provider-application", { method: "POST" });
        next = await apiRequest<ApplicationResponse>("/v1/me/provider-application");
      }
      setRecord(next);
      const isIndependent = next.providerClassification === "independent" || providerClassification === "independent";
      const profile = isIndependent ? await apiRequest<{ sitter: { name?: string; address?: string; description?: string;
        contactEmail?: string; contactPhone?: string; coverage?: string } | null }>("/v1/me/sitter") : null;
      if (profile) {
        setIndependent({ name: profile.sitter?.name ?? "", address: profile.sitter?.address ?? "",
          description: profile.sitter?.description ?? "", contactEmail: profile.sitter?.contactEmail ?? "",
          contactPhone: profile.sitter?.contactPhone ?? "", coverage: profile.sitter?.coverage ?? "" });
        setIndependentSaved(true);
      }
      if (next.organizationProfile) {
        setOrganization(normalizeOrganizationProfile(next.organizationProfile));
        setOrganizationImage(next.organizationProfile.photoPath
          ? await signedProviderProfileImageUrl(next.organizationProfile.photoPath).catch(() => null) : null);
        setOrganizationImageChanged(false);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load your application."); }
    finally { setLoading(false); }
  }, [providerClassification]);
  useEffect(() => {
    if (!isReady || !provider || restricted) return;
    const timer = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(timer);
  }, [isReady, provider, restricted, refresh]);

  async function saveOrganization() {
    setBusy(true); setError(null);
    let uploaded: string | null = null;
    let committed = false;
    try {
      if (organizationImageChanged && organizationImage && !accountId)
        throw new Error("Account details are unavailable. Try again after refreshing your session.");
      if (organizationImageChanged && organizationImage && accountId)
        uploaded = await uploadProviderProfileImage("sitter", accountId, organizationImage);
      const previous = record?.organizationProfile?.photoPath;
      const profile = { ...organization,
        name: organization.name.trim() || undefined,
        address: organization.address.trim() || undefined,
        description: organization.description.trim() || undefined,
        representativeName: organization.representativeName?.trim() || undefined,
        contactEmail: organization.contactEmail?.trim() || undefined,
        contactPhone: organization.contactPhone?.trim() || undefined,
        coverage: organization.coverage?.trim() || undefined,
        websiteUrl: organization.websiteUrl?.trim() || undefined,
        facebookUrl: organization.facebookUrl?.trim() || undefined,
        photoPath: uploaded ?? (organizationImageChanged ? null : organization.photoPath ?? null),
      };
      await apiRequest("/v1/me/provider-organization", { method: "PUT", body: JSON.stringify(profile) });
      committed = true;
      if (organizationImageChanged && previous && previous !== uploaded)
        await removeProviderProfileImages([previous]).catch(() => undefined);
      await Promise.all([refresh(), refreshProfiles()]);
    } catch (cause) {
      if (uploaded && !committed) await removeProviderProfileImages([uploaded]).catch(() => undefined);
      setError(cause instanceof Error ? cause.message : "Could not save organization details.");
    }
    finally { setBusy(false); }
  }
  async function saveIndependent() {
    setBusy(true); setError(null);
    try {
      await apiRequest("/v1/me/sitter/draft", { method: "PUT", body: JSON.stringify(independent) });
      setIndependentSaved(true);
      await Promise.all([refresh(), refreshProfiles()]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save sitter details."); }
    finally { setBusy(false); }
  }
  async function chooseOrganizationImage() {
    setPickingImage(true); setError(null);
    try {
      const uri = await pickProfileImage("provider-organization", false);
      if (uri) { setOrganizationImage(uri); setOrganizationImageChanged(true); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not select an image."); }
    finally { setPickingImage(false); }
  }
  function toggleSupportedPet(type: typeof SUPPORTED_PET_TYPES[number]) {
    setOrganization((current) => {
      const selected = current.petTypes ?? [];
      return { ...current, petTypes: selected.includes(type)
        ? selected.filter((item) => item !== type) : [...selected, type] };
    });
  }
  function toggleAllSupportedPets() {
    setOrganization((current) => ({ ...current,
      petTypes: SUPPORTED_PET_TYPES.every((type) => current.petTypes?.includes(type))
        ? [] : [...SUPPORTED_PET_TYPES] }));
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
  if (role === "pet-business") return <Screen><View style={styles.content}>
    <Text style={styles.title}>Business listings are Admin-managed</Text>
    <Text style={styles.body}>Business profile creation and visibility changes are handled by Admin.</Text>
    <PrimaryButton label="Browse businesses" onPress={() => router.replace("/stores")} />
  </View></Screen>;
  if (restricted || !provider) return <Screen><View style={styles.content}>
    <Text style={styles.title}>Provider application unavailable</Text>
    <Text style={styles.body}>This account cannot acquire another role here. If your account needs a role resolution, use the authorized account support process.</Text>
    <PrimaryButton label="Browse Petsy" onPress={() => router.replace("/")} />
  </View></Screen>;
  const status = record?.application?.application_status ?? "draft";
  const editable = status === "draft" || status === "changes_requested";
  const organizationSitter = role === "sitter" && (providerClassification ?? record?.providerClassification) === "organization";
  const sitterClassification = providerClassification ?? record?.providerClassification;
  const independentSitter = role === "sitter" && (providerClassification ?? record?.providerClassification) === "independent";
  const applicationStatusTitle = status === "submitted" ? "Application submitted"
    : status === "under_review" ? "Application under review"
    : `Application status: ${status.replaceAll("_", " ")}`;
  const organizationEditable = organizationSitter && (editable || status === "approved" && providerOperational);
  const organizationFieldsValid = organization.name.trim().length >= 2 && organization.address.trim().length >= 5 && organization.description.trim().length >= 20;
  const organizationSaved = Boolean(record?.organizationProfile && !organizationImageChanged &&
    JSON.stringify(organization) === JSON.stringify(normalizeOrganizationProfile(record.organizationProfile)));
  const independentFieldsValid = independent.name.trim().length >= 2 && independent.address.trim().length >= 5 &&
    independent.description.trim().length >= 20;
  const profileComplete = organizationSitter ? organizationFieldsValid && organizationSaved
      : independentSitter ? independentFieldsValid && independentSaved : false;
  return <Screen><View style={styles.content}>
    <Pressable accessibilityRole="link" onPress={() => router.push("/")} style={styles.back}><Ionicons name="arrow-back" size={18} color={colors.primary} /><Text style={styles.link}>Explore Petsy</Text></Pressable>
    <Text style={styles.eyebrow}>PROVIDER ONBOARDING</Text>
    <Text style={styles.title}>{role === "sitter" ? "Pet Sitter application" : "Pet Business application"}</Text>
    <Text style={styles.body}>{role === "sitter"
      ? "After you submit your application, Admin approval or verification opens your Pet Sitter workspace. Public visibility is controlled separately."
      : "Your provider role is assigned to this account. Your application, verification, and activation are reviewed separately. A saved profile or approved application does not publish your listing by itself."}</Text>
    {providerOperational ? <View style={styles.notice}><Text style={styles.body}>Your provider workspace is active.</Text><PrimaryButton label="Open workspace" onPress={() => router.replace("/sitters/home")} /></View> : null}
    {loading ? <ActivityIndicator color={colors.primary} /> : null}
    {error ? <View style={styles.notice}><Text accessibilityRole="alert" style={styles.error}>{error}</Text><PrimaryButton label="Try again" onPress={() => { void refresh(); }} /></View> : null}
    {record ? <>
      <View style={styles.card}>
        <View style={styles.applicationStatusHeader}>
          <View style={styles.applicationStatusIcon}>
            <Ionicons name={status === "submitted" || status === "under_review" ? "time-outline" : "document-text-outline"}
              size={20} color={colors.primary} />
          </View>
          <View style={styles.applicationStatusCopy}>
            <Text style={styles.cardTitle}>{applicationStatusTitle}</Text>
            {status === "submitted" || status === "under_review" ? (
              <Text style={styles.applicationStatusLabel}>Waiting for a decision</Text>
            ) : null}
          </View>
        </View>
        {record.latestReview?.reason ? <Text style={styles.body}>Admin feedback: {record.latestReview.reason}</Text> : null}
        {status === "submitted" ? <Text style={styles.body}>We’ve received your application. Our team will review it and let you know when a decision is made. Your submitted details are locked during review. Check this page for updates.</Text> : null}
        {status === "under_review" ? <Text style={styles.body}>Our team is reviewing your application now. We’ll let you know when a decision is made. Your submitted details are locked during review. Check this page for updates.</Text> : null}
        {status === "approved" ? <Text style={styles.body}>{role === "sitter"
          ? providerClassification === "organization"
            ? "Approved. Open your workspace to complete your organization profile and services. Admin can then make your listing public. Customers request preferred dates for your team to confirm."
            : "Approved. Open your workspace to complete services and availability. Admin can then make your listing public."
          : "Approved. Verification, operational activation, and launch eligibility must also be completed before public listing or provider operations."}</Text> : null}
        {status === "rejected" ? <Text style={styles.body}>This application is closed. Reapplication is not available in the initial V2 lifecycle.</Text> : null}
      </View>
      <PrimaryButton label="Check for updates" variant="outline" busy={loading}
        onPress={() => { void Promise.all([refresh(), refreshRole()]); }} />
      {!providerClassification && !record.providerClassification ? <Text style={styles.body}>Your provider classification must be assigned through the authorized provisioning process before you can submit.</Text> : null}
      {organizationEditable ? <View style={styles.card}>
        <Text style={styles.cardTitle}>{status === "approved" ? "Manage organization profile" : "Organization profile"}</Text>
        <Text style={styles.helper}>Organization details for your sitter profile.</Text>
        <Text style={styles.sectionTitle}>Organization details</Text>
        <Field title="Organization name" value={organization.name} onChangeText={(name) => setOrganization((current) => ({ ...current, name }))} />
        <Field title="Address" value={organization.address} onChangeText={(address) => setOrganization((current) => ({ ...current, address }))} />
        <Field title="About" value={organization.description} onChangeText={(description) => setOrganization((current) => ({ ...current, description }))} multiline />
        <Field title="Service area" value={organization.coverage ?? ""} onChangeText={(coverage) => setOrganization((current) => ({ ...current, coverage }))} />
        <Text style={styles.sectionTitle}>Contact</Text>
        <Field title="Representative (optional)" value={organization.representativeName ?? ""} onChangeText={(representativeName) => setOrganization((current) => ({ ...current, representativeName }))} />
        <Field title="Email (optional)" value={organization.contactEmail ?? ""} onChangeText={(contactEmail) => setOrganization((current) => ({ ...current, contactEmail }))} />
        <Field title="Phone (optional)" value={organization.contactPhone ?? ""} onChangeText={(contactPhone) => setOrganization((current) => ({ ...current, contactPhone }))} />
        <Text style={styles.sectionTitle}>Pets cared for</Text>
        <Text style={styles.helper}>Choose one or more categories.</Text>
        <View style={styles.petTypeChoices}>
          <PetTypeChoice label="All pets" selected={SUPPORTED_PET_TYPES.every((type) => organization.petTypes?.includes(type))}
            onPress={toggleAllSupportedPets} />
          {SUPPORTED_PET_TYPES.map((type) => <PetTypeChoice key={type} label={type}
            selected={organization.petTypes?.includes(type) ?? false} onPress={() => toggleSupportedPet(type)} />)}
        </View>
        <Text style={styles.sectionTitle}>Online profiles (optional)</Text>
        <Field title="Website" value={organization.websiteUrl ?? ""} onChangeText={(websiteUrl) => setOrganization((current) => ({ ...current, websiteUrl }))} />
        <Field title="Facebook page" value={organization.facebookUrl ?? ""} onChangeText={(facebookUrl) => setOrganization((current) => ({ ...current, facebookUrl }))} />
        <View style={styles.imageCard}>
          <View style={styles.imagePreview}>
            <ProfileImage uri={organizationImage} name={organization.name || "Organization"} kind="business" size={92} />
            <View style={styles.imageCopy}>
              <Text style={styles.sectionTitle}>Organization image</Text>
              <Text style={styles.helper}>Logo or team photo · optional</Text>
            </View>
          </View>
          <View style={styles.imageActions}>
            <Pressable accessibilityRole="button" disabled={busy || pickingImage} onPress={() => { void chooseOrganizationImage(); }} style={styles.imageButton}>
              <Ionicons name="image-outline" size={18} color={colors.primary} />
              <Text style={styles.imageButtonText}>{pickingImage ? "Selecting…" : organizationImage ? "Change image" : "Add image"}</Text>
            </Pressable>
            {organizationImage ? <Pressable accessibilityRole="button" disabled={busy || pickingImage} onPress={() => {
              setOrganizationImage(null); setOrganizationImageChanged(true);
            }} style={styles.removeImageButton}><Text style={styles.removeImageText}>Remove</Text></Pressable> : null}
          </View>
        </View>
        <Text style={styles.sectionTitle}>Services offered</Text>
        {(organization.services ?? []).map((service, index) => <View key={index} style={styles.field}>
          <Field title={`Service ${index + 1} name`} value={service.name} onChangeText={(name) => setOrganization((current) => ({ ...current,
            services: current.services?.map((item, position) => position === index ? { ...item, name } : item) }))} />
          <Field title={`Service ${index + 1} description`} value={service.description} multiline onChangeText={(description) => setOrganization((current) => ({ ...current,
            services: current.services?.map((item, position) => position === index ? { ...item, description } : item) }))} />
          <Pressable accessibilityRole="button" onPress={() => setOrganization((current) => ({ ...current,
            services: current.services?.filter((_, position) => position !== index) }))} style={styles.back}><Text style={styles.link}>Remove service</Text></Pressable>
        </View>)}
        <Pressable accessibilityRole="button" disabled={(organization.services?.length ?? 0) >= 12} onPress={() => setOrganization((current) => ({ ...current,
          services: [...(current.services ?? []), { name: "", description: "" }] }))} style={styles.back}><Text style={styles.link}>Add service</Text></Pressable>
        <PrimaryButton label={organizationFieldsValid ? "Save organization details" : "Save draft details"} busy={busy} disabled={busy} onPress={() => { void saveOrganization(); }} />
      </View> : null}
      {editable && independentSitter ? <View style={styles.card}>
        <Text style={styles.cardTitle}>Independent Pet Sitter profile</Text>
        <Text style={styles.body}>Tell Admin about your care service. No documents, rates, or availability are needed to submit this pilot application. You can prepare the full listing before activation.</Text>
        <Field title="Your name" value={independent.name} onChangeText={(name) => { setIndependent((current) => ({ ...current, name })); setIndependentSaved(false); }} />
        <Field title="Service location" value={independent.address} onChangeText={(address) => { setIndependent((current) => ({ ...current, address })); setIndependentSaved(false); }} />
        <Field title="About your pet care" value={independent.description} multiline onChangeText={(description) => { setIndependent((current) => ({ ...current, description })); setIndependentSaved(false); }} />
        <Field title="Contact email (optional)" value={independent.contactEmail} onChangeText={(contactEmail) => { setIndependent((current) => ({ ...current, contactEmail })); setIndependentSaved(false); }} />
        <Field title="Contact phone (optional)" value={independent.contactPhone} onChangeText={(contactPhone) => { setIndependent((current) => ({ ...current, contactPhone })); setIndependentSaved(false); }} />
        <Field title="Service coverage (optional)" value={independent.coverage} onChangeText={(coverage) => { setIndependent((current) => ({ ...current, coverage })); setIndependentSaved(false); }} />
        <PrimaryButton label="Save sitter details" busy={busy} disabled={busy} onPress={() => { void saveIndependent(); }} />
      </View> : null}
      {role === "sitter" && status === "approved" && !hasCompleteSitterProfile(sitter, sitterClassification === "organization" ? "organization" : "independent") ? <View style={styles.card}>
        <Text style={styles.cardTitle}>Prepare your service listing</Text>
        <Text style={styles.body}>{providerClassification === "organization"
          ? "Your application is approved. Complete your organization profile and services before Admin can make your listing public."
          : "Your application is approved. Complete your services and availability before Admin can make your listing public."}</Text>
        <PrimaryButton label={providerClassification === "organization" ? "Set up organization services" : "Set up services and availability"} onPress={() => router.push("/setup-profile")} />
      </View> : null}
      {editable ? <PrimaryButton label={status === "changes_requested" ? "Resubmit application" : "Submit for Admin review"}
        busy={busy} disabled={busy || !profileComplete || !providerClassification && !record.providerClassification}
        onPress={() => { void submit(); }} /> : null}
      <PrimaryButton label="Sign out" variant="outline"
        onPress={() => { void signOut().then(() => router.replace("/")); }} />
    </> : null}
  </View></Screen>;
}

function Field({ title, value, onChangeText, multiline = false }: { title: string; value: string;
  onChangeText: (value: string) => void; multiline?: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{title}</Text><TextInput accessibilityLabel={title} value={value}
    onChangeText={onChangeText} multiline={multiline} style={[styles.input, multiline && styles.multiline]} /></View>;
}
function PetTypeChoice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={onPress}
    style={[styles.petTypeChoice, selected && styles.petTypeChoiceSelected]}>
    <Ionicons name={selected ? "checkmark-circle" : "ellipse-outline"} size={19}
      color={selected ? colors.primary : colors.textMuted} />
    <Text style={[styles.petTypeText, selected && styles.petTypeTextSelected]}>{label}</Text>
  </Pressable>;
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
  applicationStatusHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  applicationStatusIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  applicationStatusCopy: { flex: 1, gap: spacing.xs },
  applicationStatusLabel: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14, marginTop: spacing.xs },
  helper: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
  notice: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.primarySoft },
  field: { gap: spacing.sm }, label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  input: { minHeight: 48, padding: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, color: colors.text, backgroundColor: colors.surface, fontFamily: fontFamily.regular },
  multiline: { minHeight: 100, textAlignVertical: "top" },
  petTypeChoices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  petTypeChoice: { minHeight: 44, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.pill, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  petTypeChoiceSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  petTypeText: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 13 },
  petTypeTextSelected: { color: colors.primary },
  imageCard: { gap: spacing.md, padding: spacing.md, borderRadius: radius.card, borderWidth: 1,
    borderColor: colors.border, backgroundColor: colors.primarySoft },
  imagePreview: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  imageCopy: { flex: 1, gap: spacing.xs },
  imageActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md },
  imageButton: { minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.input, backgroundColor: colors.surface,
    flexDirection: "row", alignItems: "center", gap: spacing.sm },
  imageButtonText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  removeImageButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm },
  removeImageText: { color: colors.error, fontFamily: fontFamily.bold, fontSize: 13 },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
