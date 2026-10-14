import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { PetProfileCard } from "./PetProfileCard";
import { useProfiles } from "./ProfileStore";

export function PetManagementScreen() {
  const { role, isReady: roleReady } = useRole();
  const { owner, isReady, error, retryLoad } = useProfiles();
  if (!roleReady || (!isReady && !error)) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  if (role !== "owner") return <Redirect href="/choose-role" />;
  if (error) return <View style={styles.loading}><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pressable accessibilityRole="button" onPress={() => { void retryLoad(); }}><Text style={styles.editText}>Try again</Text></Pressable></View>;

  const pets = owner?.pets ?? [];
  const atLimit = pets.length >= 20;
  function addPet() {
    router.push(owner ? { pathname: "/setup-profile", params: { section: "add-pet" } } : "/setup-profile");
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => router.replace("/settings")} style={styles.back}>
          <Ionicons name="arrow-back" color={colors.primary} size={19} /><Text style={styles.backText}>Settings</Text>
        </Pressable>
        <Text style={styles.eyebrow}>PET PROFILES</Text>
        <Text style={styles.title}>Manage pets</Text>
        <Text style={styles.subtitle}>Review and update the pets registered to your profile.</Text>
        {pets.length ? <View style={styles.list}>{pets.map((pet, index) => <PetProfileCard key={index} pet={pet} index={index} />)}</View> : (
          <View style={styles.emptyCard}>
            <Ionicons name="paw-outline" color={colors.primary} size={30} />
            <Text style={styles.emptyTitle}>No pets added yet</Text>
            <Text style={styles.detail}>Add your first pet to keep their care details ready for a booking.</Text>
          </View>
        )}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: atLimit }} disabled={atLimit} onPress={addPet} style={({ pressed }) => [styles.addButton, atLimit && styles.disabled, pressed && styles.pressed]}>
          <Ionicons name="add" color={colors.textOnPrimary} size={20} />
          <Text style={styles.addText}>{pets.length ? "Add pet" : "Add your first pet"}</Text>
        </Pressable>
        {atLimit ? <Text style={styles.detail}>You can register up to 20 pets.</Text> : null}
      </ScrollView>
      <AppTabBar active="settings" mode="owner" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, backgroundColor: colors.background },
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: layout.floatingNavClearance },
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1, marginTop: spacing.xl },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29, marginTop: spacing.sm },
  subtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: spacing.xs },
  list: { gap: spacing.md, marginTop: spacing.xxl },
  detail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  editText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  emptyCard: { marginTop: spacing.xxl, padding: spacing.xl, gap: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  emptyTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 18 },
  addButton: { minHeight: 48, marginTop: spacing.xl, paddingHorizontal: spacing.lg, borderRadius: radius.button, backgroundColor: colors.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm },
  addText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 15 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
