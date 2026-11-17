import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { AvailabilityCalendar } from "@/features/availability/AvailabilityCalendar";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { useSitters } from "@/features/sitters/useSitters";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, layout, spacing } from "@/styles/global";

export function SitterCalendarScreen() {
  const { activeSitterId } = useRole();
  const { sitter: profile } = useProfiles();
  const sitter = useSitters().find((item) => item.id === activeSitterId);
  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>YOUR AVAILABILITY</Text>
        <Text style={styles.title}>Set your open dates and times</Text>
        <Text style={styles.subtitle}>
          Editing {sitter?.name ?? "your profile"}. Your chosen dates and times
          {isBackendConfigured ? " sync to your shared schedule." : " appear in booking requests."}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/setup-profile")}
          style={styles.patternButton}
        >
          <Text style={styles.patternText}>
            Change{" "}
            {profile?.schedule.mode === "weekly"
              ? "weekly pattern"
              : profile?.schedule.mode === "custom"
                ? "chosen dates"
                : "schedule pattern"}
          </Text>
        </Pressable>
        <AvailabilityCalendar sitterId={activeSitterId} editable />
      </ScrollView>
      <AppTabBar active="calendar" mode="sitter" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
    gap: spacing.md,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29 },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: spacing.sm,
  },
  patternButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    marginBottom: spacing.sm,
  },
  patternText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
});
