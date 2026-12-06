import { StyleSheet, Text } from "react-native";
import { useState } from "react";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { colors, fontFamily } from "@/styles/global";

type FilterChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

export function FilterChip({ label, selected, onPress }: FilterChipProps) {
  const [focused, setFocused] = useState(false);
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.chip,
        selected && styles.selected,
        focused && (selected ? styles.focusedSelected : styles.focused),
      ]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </Text>
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    justifyContent: "center",
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  focused: { borderWidth: 2, borderColor: colors.focus },
  focusedSelected: { borderWidth: 2, borderColor: colors.secondary },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  selectedLabel: { color: colors.textOnPrimary },
});
