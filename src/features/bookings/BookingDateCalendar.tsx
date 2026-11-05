import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { calendarTheme } from "@/features/availability/calendarTheme";
import { localIsoDate, readableDate, todayIso } from "@/features/availability/dates";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { hasBookingDateConflict } from "./bookingDates";
import type { Booking } from "./BookingStore";

function followingDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + 1, 12));
}

type Props = {
  sitterId: string;
  serviceName: string;
  bookings: Booking[];
  isBlocked: (sitterId: string, date: string) => boolean;
  isDateOccupied: (sitterId: string, date: string) => boolean;
  selectedDates: string[];
  onChange: (dates: string[]) => void;
};

export function BookingDateCalendar({
  sitterId,
  serviceName,
  bookings,
  isBlocked,
  isDateOccupied,
  selectedDates,
  onChange,
}: Props) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return localIsoDate(new Date(now.getFullYear(), now.getMonth(), 1, 12));
  });
  const [focusedDate, setFocusedDate] = useState<string | null>(null);
  const today = todayIso();
  const [year, month] = visibleMonth.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const markedDates: NonNullable<CalendarProps["markedDates"]> = {};

  const canSelect = useCallback((date: string): boolean =>
    date >= today &&
      !isBlocked(sitterId, date) &&
      !isDateOccupied(sitterId, date) &&
      !(serviceName === "Overnight care" && isDateOccupied(sitterId, followingDate(date))) &&
      !hasBookingDateConflict(bookings, sitterId, date, serviceName === "Overnight care"),
  [today, isBlocked, sitterId, isDateOccupied, serviceName, bookings]);

  useEffect(() => {
    const valid = selectedDates.filter(canSelect);
    if (valid.length !== selectedDates.length) onChange(valid);
  }, [selectedDates, canSelect, onChange]);

  for (let day = 1; day <= daysInMonth; day++) {
    const date = localIsoDate(new Date(year, month - 1, day, 12));
    const past = date < today;
    const booked = isDateOccupied(sitterId, date) ||
      (serviceName === "Overnight care" && isDateOccupied(sitterId, followingDate(date))) ||
      hasBookingDateConflict(bookings, sitterId, date, serviceName === "Overnight care");
    const blocked = isBlocked(sitterId, date);
    const selected = selectedDates.includes(date) && !past && !booked && !blocked;
    const status = booked ? "booked" : blocked ? "unavailable" : "open";

    markedDates[date] = {
      selected: true,
      selectedColor: selected
        ? colors.primary
        : past
          ? colors.surfaceMuted
        : booked
          ? colors.errorSoft
          : blocked
            ? colors.warningSoft
            : colors.surface,
      selectedTextColor: selected
        ? colors.textOnPrimary
        : past
          ? colors.textMuted
        : booked
          ? colors.error
          : blocked
            ? colors.warning
            : colors.text,
      disableTouchEvent: past || booked || blocked,
      accessibilityLabel: `${readableDate(date)}: ${selected ? "selected" : status}`,
    };
  }

  function chooseDate(date: string) {
    if (selectedDates.includes(date)) {
      onChange(selectedDates.filter((selected) => selected !== date));
      return;
    }
    if (!canSelect(date)) return;
    setFocusedDate(date);
    onChange([...selectedDates, date].sort());
  }

  function addDates(dates: string[]) {
    onChange([...new Set([...selectedDates, ...dates].filter(canSelect))].sort());
  }

  function chooseWeek() {
    if (!focusedDate) return;
    const [focusYear, focusMonth, focusDay] = focusedDate.split("-").map(Number);
    const first = new Date(focusYear, focusMonth - 1, focusDay, 12);
    first.setDate(first.getDate() - first.getDay());
    addDates(Array.from({ length: 7 }, (_, offset) => {
      const date = new Date(first);
      date.setDate(date.getDate() + offset);
      return localIsoDate(date);
    }));
  }

  function chooseMonth() {
    addDates(Array.from({ length: daysInMonth }, (_, day) =>
      localIsoDate(new Date(year, month - 1, day + 1, 12))));
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.help}>Tap any open dates you need, or add an open week or month. Tap a selected day again to remove it.</Text>
      <Calendar
        initialDate={visibleMonth}
        minDate={today}
        markedDates={markedDates}
        onDayPress={(day) => chooseDate(day.dateString)}
        onMonthChange={(date) => {
          setFocusedDate(null);
          setVisibleMonth(
            localIsoDate(new Date(date.year, date.month - 1, 1, 12)),
          );
        }}
        disableArrowLeft={visibleMonth.slice(0, 7) <= today.slice(0, 7)}
        disableAllTouchEventsForDisabledDays
        hideExtraDays
        theme={calendarTheme}
      />
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={chooseMonth} style={styles.action}>
          <Text style={styles.actionText}>Add open days this month</Text>
        </Pressable>
        {focusedDate ? (
          <Pressable accessibilityRole="button" onPress={chooseWeek} style={styles.action}>
            <Text style={styles.actionText}>Add week of {readableDate(focusedDate)}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.openDot} />
          <Text style={styles.legendText}>Open</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.unavailableDot} />
          <Text style={styles.legendText}>Unavailable</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.bookedDot} />
          <Text style={styles.legendText}>Booked</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.selectedDot} />
          <Text style={styles.legendText}>Selected</Text>
        </View>
      </View>
      <View style={styles.dateSummary}>
        <Text style={styles.summaryText}>
          <Text style={styles.summaryLabel}>Selected dates: </Text>
          {selectedDates.length > 0 ? selectedDates.map(readableDate).join(" · ") : "Choose dates"}
        </Text>
        {selectedDates.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onChange([]);
            }}
            style={styles.resetButton}
          >
            <Text style={styles.resetText}>Clear dates</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.sm,
  },
  help: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  action: {
    minHeight: 44,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
  },
  actionText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  openDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  unavailableDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning,
  },
  bookedDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.errorSoft,
    borderWidth: 1,
    borderColor: colors.error,
  },
  selectedDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },
  legendText: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  dateSummary: {
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.xs,
  },
  summaryText: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  summaryLabel: { color: colors.text, fontFamily: fontFamily.bold },
  resetButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
  resetText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 12,
  },
});
