import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, spacing } from "@/styles/global";

import { MotionReveal } from "./MotionReveal";

export function LoadingState({ label = "Loading…", compact = false }: { label?: string; compact?: boolean }) {
  return <MotionReveal style={[styles.wrapper, compact && styles.compact]}>
    <View accessibilityRole="progressbar" accessibilityLabel={label} style={styles.indicator}>
      <ActivityIndicator color={colors.primary} size="small" />
    </View>
    <Text accessibilityLiveRegion="polite" style={styles.label}>{label}</Text>
  </MotionReveal>;
}

const styles = StyleSheet.create({
  wrapper: { minHeight: 180, alignItems: "center", justifyContent: "center", gap: spacing.md },
  compact: { minHeight: 90 },
  indicator: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 24, backgroundColor: colors.primarySoft },
  label: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 13, textAlign: "center" },
});
