import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { calendarTheme } from "@/features/availability/calendarTheme";
import { datesInRange, localIsoDate, readableDate, todayIso } from "@/features/availability/dates";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatBookingDates, hasBookingDateConflict } from "./bookingDates";
import type { Booking } from "./BookingStore";

function followingDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + 1, 12));
}

type Props = {
  sitterId: string;
  serviceName: string;
  maxDates: number;
  bookings: Booking[];
  isBlocked: (sitterId: string, date: string) => boolean;
  isDateOccupied: (sitterId: string, date: string) => boolean;
  selectedDates: string[];
  onChange: (dates: string[]) => void;
};

export function BookingDateCalendar({
  sitterId,
  serviceName,
  maxDates,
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
  const [selectionError, setSelectionError] = useState<string | null>(null);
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

  const invalidSelection = selectedDates.some((date) => !canSelect(date));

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
    if (!canSelect(date)) return;
    setSelectionError(null);
    if (invalidSelection || selectedDates.length !== 1 || date <= selectedDates[0]) {
      onChange([date]);
      return;
    }
    const range = datesInRange(selectedDates[0], date);
    if (range.length > maxDates) {
      setSelectionError(`Choose a range of up to ${maxDates} ${serviceName === "Overnight care" ? "nights" : "days"}.`);
      return;
    }
    const unavailable = range.find((day) => !canSelect(day));
    if (unavailable) {
      setSelectionError(`${readableDate(unavailable)} is unavailable. Choose a shorter range or another start date.`);
      return;
    }
    onChange(range);
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.help}>Tap a start date, then an end date. Every day in the range must be available. Tap again to start a new range.</Text>
      <Calendar
        initialDate={visibleMonth}
        minDate={today}
        markedDates={markedDates}
        onDayPress={(day) => chooseDate(day.dateString)}
        onMonthChange={(date) => {
          setVisibleMonth(
            localIsoDate(new Date(date.year, date.month - 1, 1, 12)),
          );
        }}
        disableArrowLeft={visibleMonth.slice(0, 7) <= today.slice(0, 7)}
        disableAllTouchEventsForDisabledDays
        hideExtraDays
        theme={calendarTheme}
      />
      {invalidSelection || selectionError ? <Text accessibilityRole="alert" style={styles.selectionError}>{invalidSelection ? "Availability changed. Tap a new start date to replace this range." : selectionError}</Text> : null}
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
          <Text style={styles.summaryLabel}>Care range: </Text>
          {selectedDates.length > 0 ? formatBookingDates(selectedDates) : "Choose a start date"}
        </Text>
        {selectedDates.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onChange([]);
              setSelectionError(null);
            }}
            style={styles.resetButton}
          >
            <Text style={styles.resetText}>Clear range</Text>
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
  selectionError: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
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
