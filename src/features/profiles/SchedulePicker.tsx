import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar } from "react-native-calendars";

import { calendarTheme } from "@/features/availability/calendarTheme";
import { localIsoDate, todayIso } from "@/features/availability/dates";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import type { Schedule } from "./ProfileStore";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const emptySchedule: Schedule = {
  mode: "none",
  dates: [],
  weekdays: [],
};

export function SchedulePicker({
  value,
  onChange,
  audience,
  showWeekdays = true,
  allowNone = false,
}: {
  value: Schedule;
  onChange: (next: Schedule) => void;
  audience: "owner" | "sitter";
  showWeekdays?: boolean;
  allowNone?: boolean;
}) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [focusedDate, setFocusedDate] = useState<string | null>(null);
  const now = new Date();
  const currentMonth = new Date(
    now.getFullYear(),
    now.getMonth() + monthOffset,
    1,
    12,
  );
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 12, 0, 12);
  const today = todayIso();
  const maxDate = localIsoDate(lastDay);
  const markedDates = Object.fromEntries(
    value.dates.map((date) => [
      date,
      { selected: true, selectedColor: colors.primary },
    ]),
  );

  function chooseMode(mode: Schedule["mode"]) {
    onChange(mode === "none" ? { ...value, mode, dates: [], weekdays: [] } : { ...value, mode });
  }
  function toggleWeekday(day: number) {
    onChange({
      ...value,
      weekdays: value.weekdays.includes(day)
        ? value.weekdays.filter((item) => item !== day)
        : [...value.weekdays, day].sort(),
    });
  }
  function toggleDate(date: string) {
    setFocusedDate(date);
    onChange({
      ...value,
      dates: value.dates.includes(date)
        ? value.dates.filter((item) => item !== date)
        : [...value.dates, date].sort(),
    });
  }
  function selectWeek() {
    if (!focusedDate) return;
    const [year, month, day] = focusedDate.split("-").map(Number);
    const first = new Date(year, month - 1, day, 12);
    first.setDate(first.getDate() - first.getDay());
    const dates = Array.from({ length: 7 }, (_, offset) => {
      const item = new Date(first);
      item.setDate(item.getDate() + offset);
      return localIsoDate(item);
    }).filter((date) => date >= today && date <= maxDate);
    onChange({
      ...value,
      dates: [...new Set([...value.dates, ...dates])].sort(),
    });
  }

  function selectMonth() {
    const days = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
    const dates = Array.from({ length: days }, (_, index) =>
      localIsoDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), index + 1, 12)),
    ).filter((date) => date >= today && date <= maxDate);
    onChange({ ...value, dates: [...new Set([...value.dates, ...dates])].sort() });
  }

  function clearDates() {
    setFocusedDate(null);
    onChange({ ...value, dates: [] });
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.help}>
        {audience === "sitter"
          ? "Pick specific dates or set repeating hours for each weekday."
          : "Add dates if you already know when you may need care."}
      </Text>
      <View style={styles.modeRow}>
        {(
          audience === "sitter"
            ? ([
                ...(allowNone ? [["none", "Overnight only"]] as const : []),
                ["custom", "Pick dates"],
                ["weekly", "Repeat weekly"],
              ] as const)
            : ([
                ["none", "Not set"],
                ["custom", "Pick dates"],
                ["weekly", "Repeat weekly"],
              ] as const)
        ).map(([mode, label]) => (
          <Pressable
            key={mode}
            accessibilityRole="radio"
            accessibilityState={{ selected: value.mode === mode }}
            onPress={() => chooseMode(mode)}
            style={[
              styles.modeButton,
              value.mode === mode && styles.activeMode,
            ]}
          >
            <Text
              style={[
                styles.modeText,
                value.mode === mode && styles.activeText,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {value.mode === "weekly" && showWeekdays && (
        <View style={styles.weekRow}>
          {DAYS.map((day, index) => (
            <Pressable
              key={day}
              accessibilityLabel={day}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: value.weekdays.includes(index) }}
              onPress={() => toggleWeekday(index)}
              style={[
                styles.weekdayButton,
                value.weekdays.includes(index) && styles.selectedDay,
              ]}
            >
              <Text
                style={[
                  styles.weekdayText,
                  value.weekdays.includes(index) && styles.selectedText,
                ]}
              >
                {day}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {value.mode === "custom" && (
        <View style={styles.calendar}>
          <Calendar
            initialDate={localIsoDate(currentMonth)}
            minDate={today}
            maxDate={maxDate}
            markedDates={markedDates}
            onDayPress={(day) => {
              if (day.dateString >= today && day.dateString <= maxDate)
                toggleDate(day.dateString);
            }}
            onMonthChange={(date) =>
              setMonthOffset(
                (date.year - now.getFullYear()) * 12 +
                  date.month -
                  now.getMonth() -
                  1,
              )
            }
            disableArrowLeft={monthOffset === 0}
            disableArrowRight={monthOffset === 11}
            disableAllTouchEventsForDisabledDays
            hideExtraDays
            theme={calendarTheme}
          />
          <Text style={styles.help}>
            {value.dates.length} {value.dates.length === 1 ? "date" : "dates"}{" "}
            selected. Move between months to add more.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={selectMonth}
            style={styles.weekAction}
          >
            <Text style={styles.weekActionText}>Select this month</Text>
          </Pressable>
          {audience === "sitter" && focusedDate ? (
            <Pressable
              accessibilityRole="button"
              onPress={selectWeek}
              style={styles.weekAction}
            >
              <Text style={styles.weekActionText}>Select this week</Text>
            </Pressable>
          ) : null}
          {value.dates.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={clearDates}
              style={styles.weekAction}
            >
              <Text style={styles.weekActionText}>Unselect all</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.md },
  heading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  optional: { color: colors.textMuted, fontFamily: fontFamily.regular },
  help: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  modeButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  activeMode: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  modeText: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 12,
  },
  activeText: { color: colors.primary },
  weekRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  weekdayButton: {
    minWidth: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  weekdayText: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 11,
  },
  selectedDay: { backgroundColor: colors.primary, borderColor: colors.primary },
  selectedText: { color: colors.textOnPrimary },
  calendar: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  weekAction: {
    minHeight: 44,
    alignSelf: "flex-start",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  weekActionText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
});
