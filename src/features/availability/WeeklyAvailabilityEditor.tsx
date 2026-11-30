import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Schedule } from "@/features/profiles/ProfileStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { TimeRangeEditor } from "./TimeRangeEditor";
import { formatTimeRange, isValidTimeWindows, minuteOf, type TimeRange } from "./timeSlots";
import { weeklyDays, weeklyWindowsForDay } from "./weeklySchedule";

const initialWindow: TimeRange = { start: "09:00", end: "17:00", overnight: false };

export function WeeklyAvailabilityEditor({ value, onChange, disabled = false }: {
  value: Schedule;
  onChange: (schedule: Schedule) => void;
  disabled?: boolean;
}) {
  const [expandedDay, setExpandedDay] = useState<number | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [copySource, setCopySource] = useState<number | null>(null);
  const [copyTargets, setCopyTargets] = useState<number[]>([]);
  const [error, setError] = useState("");

  function updateDay(day: number, windows: TimeRange[], available: boolean) {
    onChange({
      ...value,
      weekdays: available
        ? [...new Set([...value.weekdays, day])].sort()
        : value.weekdays.filter((item) => item !== day),
      weeklyWindows: { ...value.weeklyWindows, [String(day)]: windows.map((window) => ({ ...window })) },
    });
    setError("");
  }

  function toggleDay(day: number) {
    const available = value.weekdays.includes(day);
    updateDay(day, available ? [] : [initialWindow], !available);
    setExpandedDay(available ? null : day);
    setEditingIndex(null);
    setAdding(false);
    setCopySource(null);
  }

  function saveWindow(day: number, index: number | null, range: TimeRange) {
    const windows = weeklyWindowsForDay(value, day);
    const next = index === null
      ? [...windows, range]
      : windows.map((window, position) => position === index ? range : window);
    next.sort((first, second) => minuteOf(first.start) - minuteOf(second.start));
    if (!isValidTimeWindows(next)) {
      setError("These hours overlap another window. Adjust the start or end time.");
      return;
    }
    updateDay(day, next, true);
    setEditingIndex(null);
    setAdding(false);
  }

  function copyHours() {
    if (copySource === null || copyTargets.length === 0) return;
    const source = weeklyWindowsForDay(value, copySource);
    if (!source.length) return;
    const weeklyWindows = { ...value.weeklyWindows };
    copyTargets.forEach((day) => {
      weeklyWindows[String(day)] = source.map((window) => ({ ...window }));
    });
    onChange({
      ...value,
      weekdays: [...new Set([...value.weekdays, ...copyTargets])].sort(),
      weeklyWindows,
    });
    setCopySource(null);
    setCopyTargets([]);
    setError("");
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.help}>Set each day&apos;s hours. Add separate windows for breaks in your schedule.</Text>
      {weeklyDays.map(({ number, name }) => {
        const available = value.weekdays.includes(number);
        const windows = weeklyWindowsForDay(value, number);
        const expanded = expandedDay === number;
        return <View key={number} style={styles.day}>
          <View style={styles.dayHeader}>
            <Pressable
              accessibilityLabel={`${name} ${available ? "available" : "unavailable"}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: available, disabled }}
              disabled={disabled}
              onPress={() => toggleDay(number)}
              style={styles.toggle}
            >
              <Ionicons name={available ? "checkbox" : "square-outline"} size={24} color={colors.primary} />
              <Text style={styles.dayName}>{name}</Text>
            </Pressable>
            {available ? <Pressable
              accessibilityLabel={`${expanded ? "Collapse" : "Edit"} ${name} hours`}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              disabled={disabled}
              onPress={() => {
                setExpandedDay(expanded ? null : number);
                setEditingIndex(null);
                setAdding(false);
                setCopySource(null);
                setError("");
              }}
              style={styles.expand}
            >
              <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={20} color={colors.primary} />
            </Pressable> : null}
          </View>
          <Text style={styles.summary}>{available
            ? windows.length ? windows.map(formatTimeRange).join(" · ") : "Add a time window before saving."
            : "Unavailable"}</Text>
          {expanded && available ? <View style={styles.details}>
            {windows.map((window, index) => <View key={`${number}-${index}-${window.start}-${window.end}-${window.overnight}`} style={styles.window}>
              <View style={styles.windowRow}>
                <Text style={styles.windowText}>{formatTimeRange(window)}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${name} window ${index + 1}`}
                  disabled={disabled} onPress={() => { setEditingIndex(editingIndex === index ? null : index); setAdding(false); setError(""); }} style={styles.action}>
                  <Text style={styles.actionText}>Edit</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${name} window ${index + 1}`}
                  disabled={disabled} onPress={() => {
                    updateDay(number, windows.filter((_, position) => position !== index), true);
                    setEditingIndex(null);
                  }} style={styles.action}>
                  <Text style={styles.actionText}>Remove</Text>
                </Pressable>
              </View>
              {editingIndex === index ? <TimeRangeEditor value={window} allowOvernight={window.overnight}
                disabled={disabled} onSave={(range) => saveWindow(number, index, range)} /> : null}
            </View>)}
            {adding ? <TimeRangeEditor key={`add-${number}`} value={null} allowOvernight={false}
              disabled={disabled} onSave={(range) => saveWindow(number, null, range)} /> : null}
            <Pressable accessibilityRole="button" disabled={disabled || windows.length >= 48}
              onPress={() => { setAdding(!adding); setEditingIndex(null); setError(""); }} style={styles.action}>
              <Text style={styles.actionText}>{adding ? "Cancel new window" : "Add window"}</Text>
            </Pressable>
            {windows.length ? <Pressable accessibilityRole="button" disabled={disabled}
              onPress={() => { setCopySource(copySource === number ? null : number); setCopyTargets([]); }} style={styles.action}>
              <Text style={styles.actionText}>Copy these hours</Text>
            </Pressable> : null}
            {copySource === number ? <View style={styles.copy}>
              <Text style={styles.copyTitle}>Copy to selected days</Text>
              <View style={styles.actions}>
                {(["Weekdays", "Weekend"] as const).map((group) => <Pressable key={group} accessibilityRole="button"
                  disabled={disabled} onPress={() => setCopyTargets(weeklyDays.filter((day) =>
                    day.number !== number && (group === "Weekdays" ? day.number >= 1 && day.number <= 5 : day.number === 0 || day.number === 6),
                  ).map((day) => day.number))} style={styles.action}>
                  <Text style={styles.actionText}>Select {group.toLowerCase()}</Text>
                </Pressable>)}
              </View>
              <View style={styles.actions}>
                {weeklyDays.filter((day) => day.number !== number).map((day) => <Pressable key={day.number}
                  accessibilityRole="checkbox" accessibilityState={{ checked: copyTargets.includes(day.number) }}
                  disabled={disabled} onPress={() => setCopyTargets((current) => current.includes(day.number)
                    ? current.filter((item) => item !== day.number) : [...current, day.number])}
                  style={[styles.target, copyTargets.includes(day.number) && styles.targetSelected]}>
                  <Text style={[styles.targetText, copyTargets.includes(day.number) && styles.targetTextSelected]}>{day.name.slice(0, 3)}</Text>
                </Pressable>)}
              </View>
              <Pressable accessibilityRole="button" disabled={disabled || !copyTargets.length}
                onPress={copyHours} style={styles.action}>
                <Text style={styles.actionText}>Apply to selected days</Text>
              </Pressable>
            </View> : null}
          </View> : null}
        </View>;
      })}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.md },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  day: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: spacing.xs },
  dayHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  toggle: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 },
  expand: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  dayName: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  summary: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  details: { gap: spacing.sm, paddingTop: spacing.sm },
  window: { gap: spacing.sm },
  windowRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  windowText: { flex: 1, color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  action: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm },
  actionText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  copy: { gap: spacing.sm, backgroundColor: colors.primarySoft, borderRadius: radius.input, padding: spacing.md },
  copyTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  target: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill },
  targetSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  targetText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 12 },
  targetTextSelected: { color: colors.textOnPrimary },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 12 },
});
