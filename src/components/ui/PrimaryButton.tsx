import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";

import { colors, fontFamily, radius } from "@/styles/global";

import { MotionPressable } from "./MotionPressable";

type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
};

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  busy = false,
}: PrimaryButtonProps) {
  const isDisabled = disabled || busy || !onPress;
  const [focused, setFocused] = useState(false);

  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy }}
      disabled={isDisabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.button,
        isDisabled && styles.disabled,
        focused && styles.focused,
      ]}
    >
      {busy ? <ActivityIndicator color={colors.textOnPrimary} size="small" /> : null}
      <Text style={styles.label}>{label}</Text>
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
  focused: { borderWidth: 2, borderColor: colors.secondary },
  label: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
});
