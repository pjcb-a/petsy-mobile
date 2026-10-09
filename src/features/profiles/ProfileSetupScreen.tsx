import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { emptySchedule, SchedulePicker } from "./SchedulePicker";
import { useProfiles, type OwnerProfile, type Schedule } from "./ProfileStore";
import { SitterProfileForm } from "./SitterProfileForm";

function scheduleError(schedule: Schedule): string | null {
  if (schedule.mode === "custom" && schedule.dates.length === 0) return "Choose at least one date or use Not set.";
  if (schedule.mode === "weekly" && schedule.weekdays.length === 0) return "Choose at least one weekday or use Not set.";
  return null;
}

export function ProfileSetupScreen() {
  const { role, isReady: roleReady } = useRole();
  const { owner, sitter, isReady, error, saveOwner, saveSitter, retryLoad } = useProfiles();
  if (!roleReady || !isReady) return <Screen>{error ? <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><PrimaryButton label="Try again" onPress={() => { void retryLoad(); }} /></> : <ActivityIndicator color={colors.primary} />}</Screen>;
  if (!role) return <Redirect href="/choose-role" />;
  return role === "owner" ? <OwnerForm key="owner" initial={owner} save={saveOwner} /> : <SitterProfileForm key="sitter" initial={sitter} save={saveSitter} />;
}

function Header({ title, detail }: { title: string; detail: string }) {
  return <><Pressable accessibilityRole="button" onPress={() => router.replace("/choose-role")} style={styles.back}><Ionicons name="arrow-back" size={19} color={colors.primary} /><Text style={styles.backText}>Choose role</Text></Pressable><Text style={styles.eyebrow}>YOUR PETSY PROFILE</Text><Text style={styles.title}>{title}</Text><Text style={styles.subtitle}>{detail}</Text></>;
}

function Field({ label, value, onChange, placeholder, multiline = false, error }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; multiline?: boolean; error?: string }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.textMuted} multiline={multiline} textAlignVertical={multiline ? "top" : "center"} style={[styles.input, multiline && styles.multiline]} />{error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}</View>;
}

function OwnerForm({ initial, save }: { initial: OwnerProfile | null; save: (value: OwnerProfile) => Promise<void> }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [petCount, setPetCount] = useState(initial?.petCount ?? 1);
  const [petDetails, setPetDetails] = useState(initial?.petDetails ?? "");
  const [careNeeds, setCareNeeds] = useState(initial?.careNeeds ?? "");
  const [schedule, setSchedule] = useState(initial?.schedule ?? emptySchedule);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function submit() {
    const next: Record<string, string> = {};
    if (name.trim().length < 2 || name.trim().length > 80) next.name = "Enter a name between 2 and 80 characters.";
    if (address.trim().length < 5 || address.trim().length > 200) next.address = "Enter an address between 5 and 200 characters.";
    if (petDetails.trim().length < 3 || petDetails.trim().length > 500) next.petDetails = "Describe your pets in 3–500 characters.";
    if (careNeeds.trim().length < 3 || careNeeds.trim().length > 1000) next.careNeeds = "Describe their routine or special needs in 3–1,000 characters.";
    const scheduleMessage = scheduleError(schedule);
    if (scheduleMessage) next.schedule = scheduleMessage;
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true); setSaveError(null);
    try { await save({ name: name.trim(), address: address.trim(), petCount, petDetails: petDetails.trim(), careNeeds: careNeeds.trim(), schedule }); router.replace("/home"); }
    catch { setSaveError("Your profile could not be saved. Please try again."); }
    finally { setSaving(false); }
  }

  return <Screen><Header title={initial ? "Edit your pet owner profile" : "Tell us about your pets"} detail="A sitter needs the right details to decide whether they can help." />
    <View style={styles.card}>
      <Field label="Your name" value={name} onChange={setName} placeholder="Your full name" error={errors.name} />
      <Field label="Address or neighborhood" value={address} onChange={setAddress} placeholder="Street or area, Metro Manila" error={errors.address} />
      <View style={styles.field}><Text style={styles.label}>How many pets?</Text><View style={styles.counter}><Pressable accessibilityLabel="Remove one pet" accessibilityRole="button" disabled={petCount <= 1} onPress={() => setPetCount((count) => count - 1)} style={styles.counterButton}><Ionicons name="remove" size={21} color={colors.primary} /></Pressable><Text style={styles.count}>{petCount}</Text><Pressable accessibilityLabel="Add one pet" accessibilityRole="button" disabled={petCount >= 20} onPress={() => setPetCount((count) => count + 1)} style={styles.counterButton}><Ionicons name="add" size={21} color={colors.primary} /></Pressable></View></View>
      <Field label="Pet details" value={petDetails} onChange={setPetDetails} placeholder="Names, type, age, temperament" multiline error={errors.petDetails} />
      <Field label="Care instructions and needs" value={careNeeds} onChange={setCareNeeds} placeholder="Feeding, medication, routines, accessibility needs" multiline error={errors.careNeeds} />
      <SchedulePicker value={schedule} onChange={setSchedule} audience="owner" />{errors.schedule && <Text accessibilityRole="alert" style={styles.error}>{errors.schedule}</Text>}
    </View>
    {saveError && <Text accessibilityRole="alert" style={styles.error}>{saveError}</Text>}
    <Text style={styles.localNote}>Your profile is saved on this device. It does not sync to another device yet.</Text>
    <PrimaryButton label={saving ? "Saving…" : "Save and continue"} disabled={saving} onPress={() => { void submit(); }} />
  </Screen>;
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1, marginTop: spacing.xl },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29, marginTop: spacing.sm },
  subtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: spacing.sm, marginBottom: spacing.xl },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.lg, gap: spacing.xl },
  field: { gap: spacing.sm },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  input: { minHeight: layout.controlHeight, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, backgroundColor: colors.background, color: colors.text, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontFamily: fontFamily.regular, fontSize: 14 },
  multiline: { minHeight: 96 },
  counter: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input },
  counterButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  count: { minWidth: 40, textAlign: "center", color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  localNote: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, marginVertical: spacing.md },
});
