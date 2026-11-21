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

  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.button,
        isDisabled && styles.disabled,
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
  label: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
});
