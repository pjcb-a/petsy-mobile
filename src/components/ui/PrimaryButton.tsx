import { Pressable, StyleSheet, Text } from "react-native";

import { colors, fontFamily, radius } from "@/styles/global";

type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
};

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
}: PrimaryButtonProps) {
  const isDisabled = disabled || !onPress;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.button,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    backgroundColor: colors.primaryHover,
  },
  label: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
});
