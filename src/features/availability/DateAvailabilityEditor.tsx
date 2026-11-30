import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useFeedback } from "@/components/ui/FeedbackProvider";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useAvailability, type DateAvailability } from "./AvailabilityStore";
import { TimeRangeEditor } from "./TimeRangeEditor";
import { formatTimeRange, isValidTimeWindows, minuteOf, type TimeRange } from "./timeSlots";

const defaultWindow: TimeRange = { start: "09:00", end: "17:00", overnight: false };
const modes = [
  { value: "regular", label: "Use regular schedule" },
  { value: "custom", label: "Custom hours" },
  { value: "closed", label: "Unavailable" },
] as const;

export function DateAvailabilityEditor({ sitterId, date, pendingCount, onClose }: {
  sitterId: string;
  date: string;
  pendingCount: number;
  onClose: () => void;
}) {
  const { getDateAvailability, getRanges, setDateAvailability } = useAvailability();
  const { showFeedback } = useFeedback();
  const saved = getDateAvailability(sitterId, date);
  const [mode, setMode] = useState<DateAvailability["mode"]>(saved.mode);
  const [windows, setWindows] = useState<TimeRange[]>(saved.windows);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);
  const changed = mode !== saved.mode ||
    (mode === "custom" && JSON.stringify(windows) !== JSON.stringify(saved.windows));

  function chooseMode(next: DateAvailability["mode"]) {
    if (next === "custom" && mode !== "custom") {
      const regular = getRanges(sitterId, date);
      setWindows(regular.length && isValidTimeWindows(regular)
        ? regular.map((window) => ({ ...window })) : [{ ...defaultWindow }]);
    }
    setMode(next);
    setEditingIndex(null);
    setAdding(false);
    setError("");
  }

  function saveWindow(index: number | null, range: TimeRange) {
    const next = index === null ? [...windows, range]
      : windows.map((window, position) => position === index ? range : window);
    next.sort((first, second) => minuteOf(first.start) - minuteOf(second.start));
    if (!isValidTimeWindows(next)) {
      setError("These hours overlap another window. Adjust the start or end time.");
      return;
    }
    setWindows(next);
    setEditingIndex(null);
    setAdding(false);
    setError("");
  }

  async function save() {
    if (savingRef.current || !changed) return;
    if (mode === "custom" && (!windows.length || !isValidTimeWindows(windows))) {
      setError("Add at least one valid, non-overlapping time window.");
      return;
    }
    savingRef.current = true;
    setBusy(true);
    setError("");
    try {
      await setDateAvailability(sitterId, date, { mode, windows: mode === "custom" ? windows : [] });
      showFeedback("Date availability saved.");
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Date availability could not be saved.");
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  return <View style={styles.container}>
    <Text style={styles.help}>This date can use regular hours, custom hours, or be unavailable.</Text>
    <View style={styles.modeRow}>
      {modes.map((option) => <Pressable key={option.value} accessibilityRole="radio"
        accessibilityState={{ checked: mode === option.value, disabled: busy }}
        disabled={busy} onPress={() => chooseMode(option.value)}
        style={[styles.mode, mode === option.value && styles.modeSelected]}>
        <Text style={[styles.modeText, mode === option.value && styles.modeTextSelected]}>{option.label}</Text>
      </Pressable>)}
    </View>
    {mode === "custom" ? <View style={styles.windows}>
      {windows.map((window, index) => <View key={`${index}-${window.start}-${window.end}-${window.overnight}`} style={styles.window}>
        <View style={styles.windowRow}>
          <Text style={styles.windowLabel}>{formatTimeRange(window)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit window ${index + 1}`}
            disabled={busy} onPress={() => { setEditingIndex(editingIndex === index ? null : index); setAdding(false); }} style={styles.action}>
            <Text style={styles.actionText}>Edit</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove window ${index + 1}`}
            disabled={busy} onPress={() => { setWindows(windows.filter((_, position) => position !== index)); setEditingIndex(null); setError(""); }} style={styles.action}>
            <Text style={styles.actionText}>Remove</Text>
          </Pressable>
        </View>
        {editingIndex === index ? <TimeRangeEditor value={window} allowOvernight={window.overnight}
          disabled={busy} onSave={(range) => saveWindow(index, range)} /> : null}
      </View>)}
      {adding ? <TimeRangeEditor value={null} allowOvernight={false}
        disabled={busy} onSave={(range) => saveWindow(null, range)} /> : null}
      <Pressable accessibilityRole="button" disabled={busy || windows.length >= 48}
        onPress={() => { setAdding(!adding); setEditingIndex(null); }} style={styles.action}>
        <Text style={styles.actionText}>{adding ? "Cancel new window" : "Add window"}</Text>
      </Pressable>
    </View> : null}
    {pendingCount > 0 ? <Text style={styles.warning}>
      {pendingCount} pending {pendingCount === 1 ? "request" : "requests"} on this date may no longer fit these hours. Requests are checked again before acceptance.
    </Text> : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <PrimaryButton label="Save date availability" busy={busy} disabled={!changed || adding || editingIndex !== null}
      onPress={() => { void save(); }} />
    <Pressable accessibilityRole="button" disabled={busy} onPress={onClose} style={styles.action}>
      <Text style={styles.actionText}>Cancel</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.surface },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  mode: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm, borderWidth: 1,
    borderColor: colors.borderStrong, borderRadius: radius.pill },
  modeSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  modeText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 12 },
  modeTextSelected: { color: colors.textOnPrimary },
  windows: { gap: spacing.sm },
  window: { gap: spacing.sm },
  windowRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.xs },
  windowLabel: { flex: 1, color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  action: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center", paddingHorizontal: spacing.sm },
  actionText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  warning: { color: colors.warning, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 12 },
});
