import Ionicons from "@expo/vector-icons/Ionicons";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { getSampleSitter } from "@/features/sitters/sampleSitters";
import { colors, fontFamily, fontSize, radius, spacing } from "@/styles/global";

import { CareRequestForm } from "./CareRequestForm";

export function CareRequestScreen({ sitterId }: { sitterId: string | undefined }) {
  const sitter = getSampleSitter(sitterId);

  if (!sitter) {
    return (
      <Screen>
        <Text style={styles.title}>Sitter unavailable</Text>
        <Text style={styles.subtitle}>We could not find this sitter profile.</Text>
        <Link href="/sitters" style={styles.link}>Find a sitter</Link>
      </Screen>
    );
  }

  return (
    <Screen>
      <Link href={{ pathname: "/sitters/[id]", params: { id: sitter.id } }} asChild>
        <Pressable accessibilityLabel={`Back to ${sitter.name}'s profile`} accessibilityRole="button" style={styles.backButton}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={styles.backText}>Sitter profile</Text>
        </Pressable>
      </Link>

      <Text style={styles.eyebrow}>PLAN PET CARE</Text>
      <Text style={styles.title}>A little about your pets</Text>
      <Text style={styles.subtitle}>Gather the details that matter before reaching out about care.</Text>

      <View style={styles.sitterCard}>
        <View style={styles.avatar}><Text style={styles.initials}>{sitter.initials}</Text></View>
        <View style={styles.sitterCopy}>
          <Text style={styles.sitterLabel}>Planning with</Text>
          <Text style={styles.sitterName}>{sitter.name}</Text>
        </View>
        <Ionicons name="paw-outline" size={22} color={colors.primary} />
      </View>

      <CareRequestForm sitter={sitter} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  backButton: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.lg },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: fontSize.sm },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: fontSize.xs, letterSpacing: 1, marginBottom: spacing.sm },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: fontSize.title, lineHeight: 34 },
  subtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: fontSize.body, lineHeight: 24, marginTop: spacing.sm },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: fontSize.body, marginTop: spacing.lg },
  sitterCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.primarySoft, borderRadius: radius.card, padding: spacing.lg, marginTop: spacing.xl },
  avatar: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  initials: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: fontSize.sm },
  sitterCopy: { flex: 1, gap: spacing.xs },
  sitterLabel: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: fontSize.xs },
  sitterName: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: fontSize.body },
});
