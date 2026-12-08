import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar } from "react-native-calendars";

import { calendarTheme } from "@/features/availability/calendarTheme";
import { datesInRange, readableDate, todayIso } from "@/features/availability/dates";
import { TimeWheelPicker } from "@/features/availability/TimeWheelPicker";
import { formatClock, isValidTimeSlot } from "@/features/availability/timeSlots";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatBookingDates } from "./bookingDates";
import type { BookingSchedule } from "./BookingStore";

export function bookingScheduleError(schedule: BookingSchedule, overnight: boolean): string | null {
  const { dates, timePreference, timePreferences, checkOutTime } = schedule;
  const today = todayIso();
  if (!dates.length || dates.some((date) => date < today)) return "Choose dates from today onward.";
  if (!isValidTimeSlot(timePreference) || (timePreferences && dates.some((date) => !isValidTimeSlot(timePreferences[date] ?? ""))))
    return "Choose a start time for each date.";
  if (overnight && (!isValidTimeSlot(checkOutTime ?? "") || datesInRange(dates[0], dates.at(-1)!).length !== dates.length))
    return "Choose consecutive care nights and a check-out time.";
  return null;
}

export function BookingSchedulePicker({ schedule, overnight, onChange, disabled = false }: {
  schedule: BookingSchedule;
  overnight: boolean;
  onChange: (schedule: BookingSchedule) => void;
  disabled?: boolean;
}) {
  const [calendarStart, setCalendarStart] = useState<string | null>(null);
  const [activeTime, setActiveTime] = useState<string | null>(null);
  const { dates, timePreference, timePreferences, checkOutTime } = schedule;
  const today = todayIso();

  function changeDates(nextDates: string[]) {
    const nextTimes = timePreferences && nextDates.length > 1
      ? Object.fromEntries(nextDates.map((date) => [date, timePreferences[date] ?? timePreference])) : undefined;
    onChange({ ...schedule, dates: nextDates, timePreferences: nextTimes,
      timePreference: timePreferences?.[nextDates[0]] ?? timePreference });
    setActiveTime(null);
  }

  function timeField(key: string, label: string, value: string, onSelect: (time: string) => void) {
    const expanded = activeTime === key;
    return <View key={key} style={styles.group}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${formatClock(value) || "choose time"}`}
        accessibilityState={{ expanded }} disabled={disabled} onPress={() => setActiveTime(expanded ? null : key)} style={styles.control}>
        <Ionicons name="time-outline" size={19} color={colors.primary} />
        <Text style={styles.controlText}>{label}</Text>
        <Text style={styles.value}>{formatClock(value) || "Choose time"}</Text>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
      </Pressable>
      {expanded && !disabled ? <View style={styles.timePicker}>
        <TimeWheelPicker value={value || "09:00"} onDone={() => setActiveTime(null)}
          onChange={(time) => { if (isValidTimeSlot(time)) onSelect(time); }} />
        <Pressable accessibilityRole="button" onPress={() => {
          if (!value) onSelect("09:00");
          setActiveTime(null);
        }} style={styles.textButton}><Text style={styles.link}>Done</Text></Pressable>
      </View> : null}
    </View>;
  }

  return <View style={styles.group}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Care dates, ${formatBookingDates(dates, overnight)}`}
      accessibilityState={{ expanded: !!calendarStart }} disabled={disabled} onPress={() => {
        setActiveTime(null);
        setCalendarStart(calendarStart ? null : dates.find((date) => date >= today) ?? today);
      }} style={styles.control}>
      <Ionicons name="calendar-outline" size={19} color={colors.primary} />
      <View style={styles.controlText}>
        <Text style={styles.label}>{overnight ? "Care nights" : "Care dates"}</Text>
        <Text style={styles.help}>{formatBookingDates(dates, overnight)}</Text>
      </View>
      <Ionicons name={calendarStart ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
    </Pressable>
    {calendarStart && !disabled ? <View style={styles.calendar}>
      <Text style={styles.help}>{overnight ? "Select each consecutive night of the stay." : "Tap dates to add or remove them. Choose up to 60."}</Text>
      <Calendar initialDate={calendarStart} minDate={today} hideExtraDays firstDay={1}
        disableAllTouchEventsForDisabledDays theme={calendarTheme}
        markedDates={Object.fromEntries(dates.map((date) => [date, { selected: true }]))}
        onDayPress={({ dateString }) => {
          if (dates.includes(dateString)) changeDates(dates.filter((date) => date !== dateString));
          else if (dates.length < 60 && dateString >= today) changeDates([...dates, dateString].sort());
        }} />
      <View style={styles.controls}>
        {dates.length ? <Pressable accessibilityRole="button" onPress={() => changeDates([])} style={styles.textButton}>
          <Text style={styles.link}>Clear dates</Text>
        </Pressable> : null}
        <Pressable accessibilityRole="button" onPress={() => setCalendarStart(null)} style={styles.textButton}>
          <Text style={styles.link}>Done</Text>
        </Pressable>
      </View>
    </View> : null}
    {timePreferences && dates.length > 1 ? dates.map((date) => timeField(date, readableDate(date), timePreferences[date] ?? timePreference, (time) => {
      onChange({ ...schedule, timePreference: date === dates[0] ? time : timePreference,
        timePreferences: { ...timePreferences, [date]: time } });
    })) : timeField("start", overnight ? "Check-in time" : "Start time", timePreference,
      (time) => onChange({ ...schedule, timePreference: time, timePreferences: undefined }))}
    {overnight ? timeField("end", "Check-out time", checkOutTime ?? "", (time) => onChange({ ...schedule, checkOutTime: time })) : null}
    {!overnight && dates.length > 1 ? <Pressable accessibilityRole="button" disabled={disabled} style={styles.textButton} onPress={() => {
      setActiveTime(null);
      onChange({ ...schedule, timePreferences: timePreferences ? undefined
        : Object.fromEntries(dates.map((date) => [date, timePreference])) });
    }}><Text style={styles.link}>{timePreferences ? "Use the same time for all dates" : "Set different times by date"}</Text></Pressable> : null}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  controls: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.md },
  control: { flexDirection: "row", gap: spacing.sm, alignItems: "center", minHeight: 50,
    padding: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, backgroundColor: colors.surface },
  controlText: { flex: 1, color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  value: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  calendar: { gap: spacing.xs, padding: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, backgroundColor: colors.surface },
  timePicker: { padding: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, backgroundColor: colors.surface },
  textButton: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center", paddingHorizontal: spacing.sm },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
});
