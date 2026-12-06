import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";

import { colors, fontFamily, radius } from "@/styles/global";

import { MotionPressable } from "./MotionPressable";

type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: "primary" | "outline";
  hoverScale?: number;
};

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  busy = false,
  variant = "primary",
  hoverScale = 1,
}: PrimaryButtonProps) {
  const isDisabled = disabled || busy || !onPress;
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy }}
      disabled={isDisabled}
      onPress={onPress}
      hoverScale={hoverScale}
      onHoverIn={variant === "outline" ? () => setHovered(true) : undefined}
      onHoverOut={variant === "outline" ? () => setHovered(false) : undefined}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.button,
        variant === "outline" && styles.outline,
        variant === "outline" && hovered && styles.outlineHovered,
        isDisabled && styles.disabled,
        focused && styles.focused,
      ]}
    >
      {busy ? <ActivityIndicator color={variant === "outline" ? colors.primary : colors.textOnPrimary} size="small" /> : null}
      <Text style={[styles.label, variant === "outline" && styles.outlineLabel]}>{label}</Text>
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    borderRadius: radius.button,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
  },
  disabled: {
    opacity: 0.45,
  },
  outline: { borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface },
  outlineHovered: { backgroundColor: colors.primarySoft },
  outlineLabel: { color: colors.primary },
  focused: { borderWidth: 2, borderColor: colors.secondary },
  label: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
});
