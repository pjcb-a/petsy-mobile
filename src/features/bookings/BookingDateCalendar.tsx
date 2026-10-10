import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { calendarTheme } from "@/features/availability/calendarTheme";
import {
  datesInRange,
  localIsoDate,
  readableDate,
  todayIso,
} from "@/features/availability/dates";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { isDateBooked } from "./bookingDates";
import type { Booking } from "./BookingStore";

type Props = {
  sitterId: string;
  bookings: Booking[];
  isBlocked: (sitterId: string, date: string) => boolean;
  overnight: boolean;
  startDate: string;
  endDate: string;
  onChange: (startDate: string, endDate: string) => void;
};

export function BookingDateCalendar({
  sitterId,
  bookings,
  isBlocked,
  overnight,
  startDate,
  endDate,
  onChange,
}: Props) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return localIsoDate(new Date(now.getFullYear(), now.getMonth(), 1, 12));
  });
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const today = todayIso();
  const [year, month] = visibleMonth.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const markedDates: NonNullable<CalendarProps["markedDates"]> = {};

  for (let day = 1; day <= daysInMonth; day++) {
    const date = localIsoDate(new Date(year, month - 1, day, 12));
    const past = date < today;
    const booked = isDateBooked(bookings, sitterId, date);
    const blocked = isBlocked(sitterId, date);
    const inRange =
      startDate && endDate && date >= startDate && date <= endDate;
    const endpoint = date === startDate || (endDate && date === endDate);
    const status = booked ? "booked" : blocked ? "unavailable" : "open";

    markedDates[date] = {
      selected: true,
      selectedColor: past
        ? colors.surfaceMuted
        : booked
          ? colors.errorSoft
          : blocked
            ? colors.warningSoft
            : endpoint
              ? colors.primary
              : inRange
                ? colors.primarySoft
                : colors.surface,
      selectedTextColor: past
        ? colors.textMuted
        : booked
          ? colors.error
          : blocked
            ? colors.warning
            : endpoint
              ? colors.textOnPrimary
              : inRange
                ? colors.primary
                : colors.text,
      disableTouchEvent: past || booked || blocked,
      accessibilityLabel: `${readableDate(date)}: ${status}${endpoint && !past && !booked && !blocked ? ", selected" : ""}`,
    };
  }

  function chooseDate(date: string) {
    if (
      date < today ||
      isBlocked(sitterId, date) ||
      isDateBooked(bookings, sitterId, date)
    )
      return;
    setSelectionError(null);

    if (!startDate || (endDate && endDate !== startDate) || date <= startDate) {
      onChange(date, overnight ? "" : date);
      return;
    }

    const range = datesInRange(startDate, date);
    if (range.length === 0 || range.length > 366) {
      setSelectionError("Choose a date range shorter than one year.");
      return;
    }
    if (
      range.some(
        (day) =>
          isBlocked(sitterId, day) || isDateBooked(bookings, sitterId, day),
      )
    ) {
      setSelectionError(
        "That range includes an unavailable or booked day. Choose another end date.",
      );
      return;
    }
    onChange(startDate, date);
  }

  const guidance = !startDate
    ? "Tap an open date to start your request."
    : !endDate || (endDate === startDate && overnight)
      ? "Now choose a later open date for checkout."
      : endDate === startDate
        ? "Tap a later open date to extend the request, or continue with one day."
        : "Tap another open date to start a new selection.";

  return (
    <View style={styles.wrapper}>
      <Text style={styles.help}>{guidance}</Text>
      <Calendar
        initialDate={visibleMonth}
        minDate={today}
        markedDates={markedDates}
        onDayPress={(day) => chooseDate(day.dateString)}
        onMonthChange={(date) =>
          setVisibleMonth(
            localIsoDate(new Date(date.year, date.month - 1, 1, 12)),
          )
        }
        disableArrowLeft={visibleMonth.slice(0, 7) <= today.slice(0, 7)}
        disableAllTouchEventsForDisabledDays
        hideExtraDays
        theme={calendarTheme}
      />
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
          <Text style={styles.summaryLabel}>Start: </Text>
          {startDate ? readableDate(startDate) : "Choose a date"}
        </Text>
        <Text style={styles.summaryText}>
          <Text style={styles.summaryLabel}>End: </Text>
          {endDate ? readableDate(endDate) : "Choose a date"}
        </Text>
        {startDate ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onChange("", "");
              setSelectionError(null);
            }}
            style={styles.resetButton}
          >
            <Text style={styles.resetText}>Choose different dates</Text>
          </Pressable>
        ) : null}
      </View>
      {selectionError && (
        <Text accessibilityRole="alert" style={styles.error}>
          {selectionError}
        </Text>
      )}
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
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
});
