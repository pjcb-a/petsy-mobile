import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import { hasCompleteOwnerProfile, hasCompleteSitterProfile, useProfiles } from "@/features/profiles/ProfileStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useRole, type AppRole } from "./RoleStore";
import { marketplaceDestination, type MarketplaceIntent } from "./marketplaceIntent";

const workspaces = {
  owner: { icon: "heart-outline", title: "Pet owner", start: "Set up pet owner profile", open: "Open pet owner workspace", confirm: "Set up your pet owner profile?", detail: "Add your details and pets to request care and review businesses.", home: "/home" },
  sitter: { icon: "paw-outline", title: "Pet sitter", start: "Start pet sitting", open: "Open pet sitter workspace", confirm: "Start pet sitting?", detail: "Build a sitter profile, set your services and rates, and choose when you are available.", home: "/sitters/home" },
  "pet-business": { icon: "storefront-outline", title: "Pet business", start: "List your pet business", open: "Open business workspace", confirm: "List your pet business?", detail: "Add your business details, services, and photos so pet owners can find you.", home: "/business/home" },
} as const;

export function WorkspaceOptions({ providersOnly = false, intent = {} }: { providersOnly?: boolean; intent?: MarketplaceIntent }) {
  const { role, accountId, chooseRole } = useRole();
  const { owner, sitter, business, isReady: profilesReady } = useProfiles();
  const [pending, setPending] = useState<AppRole | null>(null);
  const [busy, setBusy] = useState<AppRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const actionInFlight = useRef(false);
  const choices: AppRole[] = providersOnly ? ["sitter", "pet-business"] : ["owner", "sitter", "pet-business"];
  const available = choices.filter((choice) => choice !== role);
  const complete = (choice: AppRole) => choice === "owner"
    ? hasCompleteOwnerProfile(owner)
    : choice === "sitter"
      ? hasCompleteSitterProfile(sitter)
      : hasCompleteBusinessProfile(business) && business?.ownerAccountId === accountId;

  async function openWorkspace(choice: AppRole) {
    if (actionInFlight.current || !profilesReady || !accountId) return;
    actionInFlight.current = true;
    setBusy(choice);
    setError(null);
    try {
      await chooseRole(choice);
      setPending(null);
      if (choice === "owner" && (intent.bookingSitterId || intent.inquiryBusinessId))
        router.replace(complete(choice) ? marketplaceDestination(intent) : { pathname: "/setup-profile", params: intent });
      else router.replace(choice === "owner" || complete(choice) ? workspaces[choice].home : "/setup-profile");
    } catch {
      setError("This workspace could not be opened. Please try again.");
    } finally {
      actionInFlight.current = false;
      setBusy(null);
    }
  }

  if (!role || !available.length) return null;

  return <View style={styles.section}>
    <Text style={styles.heading}>{providersOnly ? "Grow with Petsy" : "Your workspaces"}</Text>
    <Text style={styles.intro}>{providersOnly
      ? "Offer pet care or list your business using this account."
      : "Move between caring for your pets and the services you offer."}</Text>
    {error && !pending ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <View style={styles.options}>
      {available.map((choice) => {
        const configured = complete(choice);
        const item = workspaces[choice];
        return <Pressable
          key={choice}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy !== null || !profilesReady }}
          disabled={busy !== null || !profilesReady}
          onPress={() => {
            if (configured) void openWorkspace(choice);
            else {
              setError(null);
              setPending(choice);
            }
          }}
          style={({ pressed }) => [styles.option, pressed && styles.pressed]}
        >
          <View style={styles.icon}><Ionicons name={item.icon} color={colors.primary} size={24} /></View>
          <View style={styles.optionCopy}>
            <Text style={styles.optionTitle}>{configured ? item.open : item.start}</Text>
            <Text style={styles.optionDetail}>{choice === "owner" && (intent.bookingSitterId || intent.inquiryBusinessId) ? "Continue your request as a pet owner" : configured ? "Continue with your saved profile" : item.detail}</Text>
          </View>
          {busy === choice ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="arrow-forward" color={colors.primary} size={20} />}
        </Pressable>;
      })}
    </View>
    <Modal visible={pending !== null} transparent animationType="fade" onRequestClose={() => { if (!busy) setPending(null); }}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close confirmation" onPress={() => { if (!busy) setPending(null); }} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal style={styles.dialog}>
          <View style={styles.dialogIcon}><Ionicons name={pending ? workspaces[pending].icon : "paw-outline"} color={colors.primary} size={28} /></View>
          <Text style={styles.dialogTitle}>{pending ? workspaces[pending].confirm : "Open workspace?"}</Text>
          <Text style={styles.dialogBody}>{pending ? workspaces[pending].detail : ""} Your current profile and activity stay with this account. You can return through Settings.</Text>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <View style={styles.dialogActions}>
            <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => setPending(null)} style={[styles.dialogButton, styles.cancel]}><Text style={styles.cancelText}>Not now</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => { if (pending) void openWorkspace(pending); }} style={[styles.dialogButton, styles.confirm]}>
              {busy ? <ActivityIndicator color={colors.textOnPrimary} /> : <Text style={styles.confirmText}>Continue</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.xxxl, gap: spacing.sm },
  heading: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 20 },
  intro: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 20, marginBottom: spacing.sm },
  options: { gap: spacing.md },
  option: { minHeight: 88, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  pressed: { opacity: 0.75 },
  icon: { width: 46, height: 46, alignItems: "center", justifyContent: "center", borderRadius: radius.card, backgroundColor: colors.primarySoft },
  optionCopy: { flex: 1, gap: spacing.xs },
  optionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 15 },
  optionDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, backgroundColor: "rgba(34, 35, 32, 0.48)" },
  dialog: { width: "100%", maxWidth: 420, gap: spacing.md, padding: spacing.xl, borderRadius: radius.modal, backgroundColor: colors.surface },
  dialogIcon: { width: 52, height: 52, alignItems: "center", justifyContent: "center", borderRadius: radius.card, backgroundColor: colors.primarySoft },
  dialogTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 22 },
  dialogBody: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  dialogActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  dialogButton: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.button },
  cancel: { borderWidth: 1, borderColor: colors.borderStrong },
  confirm: { backgroundColor: colors.primary },
  cancelText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  confirmText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 14 },
});
