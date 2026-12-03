import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { TimeWheelPicker } from "./TimeWheelPicker";
import {
  formatClock,
  formatTimeRange,
  isValidTimeRange,
  type TimeRange,
} from "./timeSlots";

export function TimeRangeEditor({
  value,
  onSave,
  disabled = false,
  allowOvernight = true,
}: {
  value: TimeRange | null;
  onSave: (range: TimeRange) => void;
  disabled?: boolean;
  allowOvernight?: boolean;
}) {
  const [draft, setDraft] = useState<TimeRange>(
    value ?? { start: "09:00", end: "17:00", overnight: false },
  );
  const [active, setActive] = useState<"start" | "end" | null>(null);
  const [error, setError] = useState("");

  function save() {
    const valid: boolean = isValidTimeRange(draft) && (allowOvernight || !draft.overnight);
    if (!valid) {
      setError(
        draft.overnight
          ? "For an overnight stay, choose an end time on the following day."
          : "End time must be later than start time.",
      );
      return;
    }
    setError("");
    setActive(null);
    onSave(draft);
  }

  return (
    <View style={styles.wrapper}>
      {value ? (
        <Text style={styles.summary}>Saved: {formatTimeRange(value)}</Text>
      ) : (
        <Text style={styles.help}>
          Choose a start and end time, then save the range.
        </Text>
      )}
      <View style={styles.row}>
        {(["start", "end"] as const).map((field) => (
          <Pressable
            key={field}
            accessibilityRole="button"
            accessibilityLabel={`Choose ${field} time`}
            onPress={() => setActive(active === field ? null : field)}
            disabled={disabled}
            style={[styles.timeButton, active === field && styles.activeButton]}
          >
            <Text style={styles.label}>
              {field === "start" ? "Start time" : "End time"}
            </Text>
            <Text style={styles.time}>{formatClock(draft[field])}</Text>
          </Pressable>
        ))}
      </View>
      {active ? (
        <View style={styles.wheel}>
          <Text style={styles.label}>
            {active === "start" ? "Start time" : "End time"} · hour, minute,
            AM/PM
          </Text>
          <TimeWheelPicker
            value={draft[active]}
            onChange={(time) => {
              setDraft((current) => ({ ...current, [active]: time }));
              setError("");
            }}
            onDone={() => setActive(null)}
          />
        </View>
      ) : null}
      {allowOvernight ? <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: draft.overnight }}
        disabled={disabled}
        onPress={() => {
          setDraft((current) => ({
            ...current,
            overnight: !current.overnight,
          }));
          setError("");
        }}
        style={styles.overnight}
      >
        <Ionicons
          name={draft.overnight ? "checkbox" : "square-outline"}
          size={24}
          color={colors.primary}
        />
        <View style={styles.overnightCopy}>
          <Text style={styles.label}>Overnight stay</Text>
          <Text style={styles.help}>End time is on the following day.</Text>
        </View>
      </Pressable> : null}
      <Text style={styles.summary}>Selected: {formatTimeRange(draft)}</Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={save}
        style={[styles.save, disabled && styles.disabled]}
      >
        <Text style={styles.saveText}>Save time range</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.md },
  row: { flexDirection: "row", gap: spacing.sm },
  timeButton: {
    flex: 1,
    minHeight: 68,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    justifyContent: "center",
    gap: spacing.xs,
  },
  activeButton: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  time: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 16 },
  wheel: {
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.input,
    padding: spacing.sm,
  },
  overnight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 48,
  },
  overnightCopy: { flex: 1 },
  help: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  summary: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 12 },
  save: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderRadius: radius.input,
  },
  saveText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  disabled: { opacity: 0.5 },
});
