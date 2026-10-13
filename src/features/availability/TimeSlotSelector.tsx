import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatTimeSlot, TIME_SLOT_STARTS } from "./timeSlots";

export function TimeSlotSelector({
  selected,
  onChange,
  disabled = false,
}: {
  selected: string[];
  onChange: (slots: string[]) => void;
  disabled?: boolean;
}) {
  // Keep older saved half-hour or custom starts visible and removable.
  const [savedCustomSlots] = useState(() => selected.filter((slot) => !TIME_SLOT_STARTS.includes(slot)));
  const options = [...new Set([...TIME_SLOT_STARTS, ...savedCustomSlots, ...selected])].sort();

  return (
    <View style={styles.grid}>
      {options.map((slot) => {
        const checked = selected.includes(slot);
        return (
          <Pressable
            key={slot}
            accessibilityRole="checkbox"
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            onPress={() => onChange(checked
              ? selected.filter((value) => value !== slot)
              : [...selected, slot].sort())}
            style={[styles.slot, checked && styles.selected, disabled && styles.disabled]}
          >
            <Text style={[styles.label, checked && styles.selectedLabel]}>
              {formatTimeSlot(slot)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  slot: {
    minHeight: 44,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  disabled: { opacity: 0.55 },
  label: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
  selectedLabel: { color: colors.primary },
});
