import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { AvailabilityCalendar } from "@/features/availability/AvailabilityCalendar";
import { WeeklyAvailabilityEditor } from "@/features/availability/WeeklyAvailabilityEditor";
import { hasValidWeeklySchedule } from "@/features/availability/weeklySchedule";
import { useProfiles, type Schedule, type SitterProfile } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { useSitters } from "@/features/sitters/useSitters";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

function WeeklyPatternEditor({ profile, save }: {
  profile: SitterProfile;
  save: (profile: SitterProfile) => Promise<void>;
}) {
  const { showFeedback } = useFeedback();
  const [schedule, setSchedule] = useState<Schedule>(profile.schedule);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);
  const changed = JSON.stringify(schedule) !== JSON.stringify(profile.schedule);

  async function saveHours() {
    if (savingRef.current || !changed) return;
    if (!hasValidWeeklySchedule(schedule)) {
      setError("Choose at least one window for every available day.");
      return;
    }
    savingRef.current = true;
    setBusy(true);
    setError("");
    try {
      await save({ ...profile, schedule });
      showFeedback("Weekly hours saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Weekly hours could not be saved. Try again.");
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  return <View style={styles.weeklyCard}>
    <Text style={styles.weeklyTitle}>Recurring weekly hours</Text>
    <WeeklyAvailabilityEditor value={schedule} onChange={(next) => { setSchedule(next); setError(""); }} disabled={busy} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <PrimaryButton label="Save weekly hours" onPress={() => { void saveHours(); }} disabled={!changed} busy={busy} />
  </View>;
}

export function SitterCalendarScreen() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { activeSitterId, providerClassification } = useRole();
  const { sitter: profile, saveSitter } = useProfiles();
  const sitter = useSitters().find((item) => item.id === activeSitterId);
  if (providerClassification === "organization") return <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Organization availability</Text>
      <Text style={styles.subtitle}>Aggregate availability and booking capacity require an approved organization policy.</Text>
      <PrimaryButton label="Back to provider home" onPress={() => router.replace("/sitters/home")} />
    </ScrollView>
  </SafeAreaView>;
  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>YOUR AVAILABILITY</Text>
        <Text style={styles.title}>Set your open dates and times</Text>
        <Text style={styles.subtitle}>
          Editing {sitter?.name ?? "your profile"}. Your chosen dates and times
          {isBackendConfigured ? " sync to your shared schedule." : " appear in booking requests."}
        </Text>
        <Text style={styles.subtitle}>Set recurring windows and date-specific changes below. Existing confirmed reservations remain recorded when availability changes.</Text>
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
        {profile?.schedule.mode === "weekly" ? <WeeklyPatternEditor
          key={JSON.stringify(profile.schedule)} profile={profile} save={saveSitter} /> : null}
        <AvailabilityCalendar sitterId={activeSitterId} editable />
      </ScrollView>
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
  weeklyCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  weeklyTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 19 },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 12 },
});
