import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { MotionPressable } from "./MotionPressable";
import { MotionReveal } from "./MotionReveal";

type EmptyStateProps = {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
};

export function EmptyState({ icon, title, description, actionLabel, onAction, compact = false }: EmptyStateProps) {
  return <MotionReveal style={[styles.card, compact && styles.compact]}>
    <View style={styles.icon}><Ionicons name={icon} size={24} color={colors.primary} /></View>
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    <Text style={styles.description}>{description}</Text>
    {actionLabel && onAction ? <MotionPressable
      accessibilityRole="button"
      onPress={onAction}
      style={styles.action}
    >
      <Text style={styles.actionText}>{actionLabel}</Text>
      <Ionicons name="arrow-forward" size={16} color={colors.primary} />
    </MotionPressable> : null}
  </MotionReveal>;
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  compact: { paddingVertical: spacing.xl },
  icon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.input,
    backgroundColor: colors.primarySoft,
    marginBottom: spacing.xs,
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17, textAlign: "center" },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, textAlign: "center" },
  action: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  actionText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
});
