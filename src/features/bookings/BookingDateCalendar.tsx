import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { calendarTheme } from "@/features/availability/calendarTheme";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { MotionReveal } from "@/components/ui/MotionReveal";
import { datesInCalendarMonth, datesInCalendarWeek, datesInRange, localIsoDate, readableDate, todayIso } from "@/features/availability/dates";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatBookingDates, hasBookingDateConflict } from "./bookingDates";
import type { Booking } from "./BookingStore";

type SelectionMode = "days" | "week" | "month";

const selectionModes: { key: SelectionMode; label: string; accessibilityLabel: string }[] = [
  { key: "days", label: "Days", accessibilityLabel: "Choose specific days" },
  { key: "week", label: "Week", accessibilityLabel: "Choose a Monday to Sunday week" },
  { key: "month", label: "Month", accessibilityLabel: "Choose a full calendar month" },
];

function followingDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + 1, 12));
}

type Props = {
  sitterId: string;
  serviceName: string;
  initialMonth?: string;
  minimumDate?: string;
  availabilityLoading?: boolean;
  requestMode?: boolean;
  onMonthChange?: (month: string) => void;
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
  initialMonth,
  minimumDate,
  availabilityLoading = false,
  requestMode = false,
  onMonthChange,
  maxDates,
  bookings,
  isBlocked,
  isDateOccupied,
  selectedDates,
  onChange,
}: Props) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    if (initialMonth) return initialMonth;
    const now = new Date();
    return localIsoDate(new Date(now.getFullYear(), now.getMonth(), 1, 12));
  });
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [mode, setMode] = useState<SelectionMode>("days");
  const modeIndex = selectionModes.findIndex((option) => option.key === mode);
  const today = minimumDate ?? todayIso();
  const [year, month] = visibleMonth.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const markedDates: NonNullable<CalendarProps["markedDates"]> = {};

  const canSelect = useCallback((date: string): boolean =>
    !availabilityLoading && date >= today && (requestMode ||
      !isBlocked(sitterId, date) &&
      !isDateOccupied(sitterId, date) &&
      !(serviceName === "Overnight care" && isDateOccupied(sitterId, followingDate(date))) &&
      !hasBookingDateConflict(bookings, sitterId, date, serviceName === "Overnight care")),
  [availabilityLoading, today, requestMode, isBlocked, sitterId, isDateOccupied, serviceName, bookings]);

  const invalidSelection = !availabilityLoading && selectedDates.some((date) => !canSelect(date));

  for (let day = 1; day <= daysInMonth; day++) {
    const date = localIsoDate(new Date(year, month - 1, day, 12));
    const past = date < today;
    const booked = !requestMode && (isDateOccupied(sitterId, date) ||
      (serviceName === "Overnight care" && isDateOccupied(sitterId, followingDate(date))) ||
      hasBookingDateConflict(bookings, sitterId, date, serviceName === "Overnight care"));
    const blocked = !requestMode && isBlocked(sitterId, date);
    const selected = selectedDates.includes(date) && !availabilityLoading && !past && !booked && !blocked;
    const status = requestMode ? "requestable" : availabilityLoading ? "checking availability"
      : booked ? "booked" : blocked ? "unavailable" : "open";

    markedDates[date] = {
      selected: true,
      selectedColor: availabilityLoading
        ? colors.surfaceMuted
        : selected
        ? colors.primary
        : past
          ? colors.surfaceMuted
        : booked
          ? colors.errorSoft
          : blocked
            ? colors.warningSoft
            : colors.surface,
      selectedTextColor: availabilityLoading
        ? colors.textMuted
        : selected
        ? colors.textOnPrimary
        : past
          ? colors.textMuted
        : booked
          ? colors.error
          : blocked
            ? colors.warning
            : colors.text,
      disableTouchEvent: availabilityLoading || past || booked || blocked,
      accessibilityLabel: `${readableDate(date)}: ${selected ? "selected" : status}`,
    };
  }

  function chooseDate(date: string) {
    if (!canSelect(date)) return;
    setSelectionError(null);
    if (mode === "days") {
      const current = invalidSelection ? [] : selectedDates;
      if (serviceName === "Overnight care") {
        if (current.includes(date)) {
          onChange([]);
          return;
        }
        const first = current.length ? current[0] < date ? current[0] : date : date;
        const last = current.length ? current[current.length - 1] > date
          ? current[current.length - 1] : date : date;
        const stay = datesInRange(first, last);
        if (stay.length > maxDates) {
          setSelectionError(`Choose up to ${maxDates} nights.`);
          return;
        }
        const unavailable = stay.find((night) => !canSelect(night));
        if (unavailable) {
          setSelectionError(`${readableDate(unavailable)} is unavailable. Choose a different stay.`);
          return;
        }
        onChange(stay);
        return;
      }
      if (current.includes(date)) {
        onChange(current.filter((selected) => selected !== date));
      } else if (current.length >= maxDates) {
        setSelectionError(`Choose up to ${maxDates} ${serviceName === "Overnight care" ? "nights" : "days"}.`);
      } else {
        onChange([...current, date].sort());
      }
      return;
    }

    const range = mode === "week" ? datesInCalendarWeek(date) : datesInCalendarMonth(date);
    if (range.length > maxDates) {
      setSelectionError(`This sitter allows up to ${maxDates} ${serviceName === "Overnight care" ? "nights" : "days"}. Choose a shorter option.`);
      return;
    }
    if (range[0] < today) {
      setSelectionError(mode === "week"
        ? "Choose a future Monday–Sunday week, or use Days for the rest of this week."
        : "Choose a future month to include every day. Use Days for the rest of this month.");
      return;
    }
    const unavailable = range.find((day) => !canSelect(day));
    if (unavailable) {
      setSelectionError(`${readableDate(unavailable)} is unavailable. Choose another ${mode} or select specific days.`);
      return;
    }
    onChange(range);
  }

  function chooseMode(nextMode: SelectionMode) {
    if (mode === nextMode) return;
    setMode(nextMode);
    setSelectionError(null);
    onChange([]);
  }

  const modeSwipe = Gesture.Pan()
    .activeOffsetX([-30, 30])
    .failOffsetY([-12, 12])
    .runOnJS(true)
    .onEnd((event) => {
      if (Math.abs(event.translationX) < 60) return;
      const nextIndex = Math.max(0, Math.min(selectionModes.length - 1, modeIndex + (event.translationX < 0 ? 1 : -1)));
      chooseMode(selectionModes[nextIndex].key);
    });

  return (
    <View style={styles.wrapper}>
      <Text style={styles.modeLabel}>Choose how to select dates</Text>
      <GestureDetector gesture={modeSwipe}>
      <View style={styles.modes}>
        {selectionModes.map((option) => <MotionPressable
          key={option.key}
          accessibilityRole="button"
          accessibilityLabel={option.accessibilityLabel}
          accessibilityState={{ selected: mode === option.key }}
          onPress={() => chooseMode(option.key)}
          style={[styles.modeButton, mode === option.key && styles.modeSelected]}
        ><Text style={[styles.modeText, mode === option.key && styles.modeSelectedText]}>{option.label}</Text></MotionPressable>)}
      </View>
      </GestureDetector>
      <Text style={styles.swipeHint}>Tap a choice or swipe across to change it.</Text>
      <Text style={styles.help}>{requestMode
        ? "Select preferred dates. The organization will confirm its schedule after reviewing your request."
        : mode === "days"
        ? "Tap the days you need. Tap a selected day again to remove it."
        : mode === "week"
          ? "Tap any day in a future Monday–Sunday week. Every day must be available."
          : "Swipe to a future month, then tap any day in it. Every day must be available."}</Text>
      <Calendar
        initialDate={visibleMonth}
        firstDay={1}
        minDate={today}
        markedDates={markedDates}
        onDayPress={(day) => chooseDate(day.dateString)}
        onMonthChange={(date) => {
          const month = localIsoDate(new Date(date.year, date.month - 1, 1, 12));
          setVisibleMonth(month);
          onMonthChange?.(month);
        }}
        disableArrowLeft={visibleMonth.slice(0, 7) <= today.slice(0, 7)}
        disableAllTouchEventsForDisabledDays
        enableSwipeMonths
        hideExtraDays
        theme={calendarTheme}
      />
      {invalidSelection || selectionError ? <MotionReveal><Text accessibilityRole="alert" style={styles.selectionError}>{invalidSelection ? "Availability changed. Choose dates again." : selectionError}</Text></MotionReveal> : null}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.openDot} />
          <Text style={styles.legendText}>{requestMode ? "Requestable" : "Open"}</Text>
        </View>
        {!requestMode ? <View style={styles.legendItem}>
          <View style={styles.unavailableDot} />
          <Text style={styles.legendText}>Unavailable</Text>
        </View> : null}
        {!requestMode ? <View style={styles.legendItem}>
          <View style={styles.bookedDot} />
          <Text style={styles.legendText}>Booked</Text>
        </View> : null}
        <View style={styles.legendItem}>
          <View style={styles.selectedDot} />
          <Text style={styles.legendText}>Selected</Text>
        </View>
      </View>
      <View style={styles.dateSummary}>
        <Text accessibilityLiveRegion="polite" style={styles.summaryText}>
          <Text style={styles.summaryLabel}>Care dates: </Text>
          {selectedDates.length > 0 ? formatBookingDates(selectedDates, serviceName === "Overnight care") : "None selected"}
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
  modeLabel: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14, paddingHorizontal: spacing.xs },
  modes: { flexDirection: "row", gap: spacing.xs, padding: spacing.xs, borderRadius: radius.input, backgroundColor: colors.surfaceMuted },
  modeButton: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.sm },
  modeSelected: { backgroundColor: colors.primary },
  swipeHint: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 11, paddingHorizontal: spacing.xs },
  modeText: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 14 },
  modeSelectedText: { color: colors.textOnPrimary },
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
