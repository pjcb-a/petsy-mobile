import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { localIsoDate, todayIso } from "@/features/availability/dates";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import type { Schedule } from "./ProfileStore";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const emptySchedule: Schedule = { mode: "none", dates: [], weekdays: [] };

export function SchedulePicker({ value, onChange, audience }: { value: Schedule; onChange: (next: Schedule) => void; audience: "owner" | "sitter" }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const month = new Date(new Date().getFullYear(), new Date().getMonth() + monthOffset, 1, 12);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const cells = [...Array<null>(month.getDay()).fill(null), ...Array.from({ length: new Date(year, monthIndex + 1, 0).getDate() }, (_, index) => index + 1)];

  function chooseMode(mode: Schedule["mode"]) { onChange({ ...value, mode }); }
  function toggleWeekday(day: number) { onChange({ ...value, weekdays: value.weekdays.includes(day) ? value.weekdays.filter((item) => item !== day) : [...value.weekdays, day].sort() }); }
  function toggleDate(date: string) { onChange({ ...value, dates: value.dates.includes(date) ? value.dates.filter((item) => item !== date) : [...value.dates, date].sort() }); }

  return <View style={styles.wrapper}>
    <Text style={styles.heading}>{audience === "sitter" ? "Available days" : "Preferred care days"} <Text style={styles.optional}>(optional)</Text></Text>
    <Text style={styles.help}>{audience === "sitter" ? "Leave open to show every unblocked day. You can adjust dates later." : "Add dates if you already know when you may need care."}</Text>
    <View style={styles.modeRow}>
      {([ ["none", "Not set"], ["custom", "Pick dates"], ["weekly", "Repeat weekly"] ] as const).map(([mode, label]) =>
        <Pressable key={mode} accessibilityRole="radio" accessibilityState={{ selected: value.mode === mode }} onPress={() => chooseMode(mode)} style={[styles.modeButton, value.mode === mode && styles.activeMode]}><Text style={[styles.modeText, value.mode === mode && styles.activeText]}>{label}</Text></Pressable>)}
    </View>
    {value.mode === "weekly" && <View style={styles.weekRow}>{DAYS.map((day, index) => <Pressable key={day} accessibilityLabel={day} accessibilityRole="checkbox" accessibilityState={{ checked: value.weekdays.includes(index) }} onPress={() => toggleWeekday(index)} style={[styles.weekdayButton, value.weekdays.includes(index) && styles.selectedDay]}><Text style={[styles.weekdayText, value.weekdays.includes(index) && styles.selectedText]}>{day.slice(0, 1)}</Text></Pressable>)}</View>}
    {value.mode === "custom" && <View style={styles.calendar}>
      <View style={styles.monthRow}><Pressable accessibilityLabel="Previous month" accessibilityRole="button" disabled={monthOffset === 0} onPress={() => setMonthOffset((current) => current - 1)} style={styles.arrow}><Ionicons name="chevron-back" size={19} color={monthOffset === 0 ? colors.borderStrong : colors.primary} /></Pressable><Text style={styles.month}>{month.toLocaleDateString("en-PH", { month: "long", year: "numeric" })}</Text><Pressable accessibilityLabel="Next month" accessibilityRole="button" disabled={monthOffset === 11} onPress={() => setMonthOffset((current) => current + 1)} style={styles.arrow}><Ionicons name="chevron-forward" size={19} color={monthOffset === 11 ? colors.borderStrong : colors.primary} /></Pressable></View>
      <View style={styles.grid}>{DAYS.map((day) => <Text key={day} style={styles.dayHeading}>{day.slice(0, 1)}</Text>)}{cells.map((day, index) => {
        if (day === null) return <View key={`blank-${index}`} style={styles.cell} />;
        const date = localIsoDate(new Date(year, monthIndex, day, 12));
        const selected = value.dates.includes(date);
        const past = date < todayIso();
        return <View key={date} style={styles.cell}><Pressable accessibilityLabel={`${date}${selected ? ", selected" : ""}`} accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled: past }} disabled={past} onPress={() => toggleDate(date)} style={[styles.dateButton, selected && styles.selectedDay, past && styles.pastDay]}><Text style={[styles.dateText, selected && styles.selectedText, past && styles.pastText]}>{day}</Text></Pressable></View>;
      })}</View>
      <Text style={styles.help}>{value.dates.length} {value.dates.length === 1 ? "date" : "dates"} selected. Move between months to add more.</Text>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.md },
  heading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  optional: { color: colors.textMuted, fontFamily: fontFamily.regular },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  modeButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill, backgroundColor: colors.surface },
  activeMode: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  modeText: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
  activeText: { color: colors.primary },
  weekRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.xs },
  weekdayButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong },
  weekdayText: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 13 },
  selectedDay: { backgroundColor: colors.primary, borderColor: colors.primary },
  selectedText: { color: colors.textOnPrimary },
  calendar: { gap: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  month: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 14 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayHeading: { width: "14.2857%", textAlign: "center", color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 11, paddingVertical: spacing.sm },
  cell: { width: "14.2857%", alignItems: "center", paddingVertical: 2 },
  dateButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  dateText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 12 },
  pastDay: { backgroundColor: colors.surfaceMuted },
  pastText: { color: colors.borderStrong },
});
