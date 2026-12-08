import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { calendarTheme } from "@/features/availability/calendarTheme";
import { MotionReveal } from "@/components/ui/MotionReveal";
import { datesInRange, isValidIsoDate, localIsoDate, readableDate, todayIso } from "@/features/availability/dates";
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
  const [requestSelectionMode, setRequestSelectionMode] = useState<"multiple" | "range">("multiple");
  const [requestRangeStart, setRequestRangeStart] = useState<string | null>(null);
  const [pendingRequestDates, setPendingRequestDates] = useState<string[]>([]);
  const today = minimumDate ?? todayIso();
  const [year, month] = visibleMonth.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const markedDates: NonNullable<CalendarProps["markedDates"]> = {};

  const canSelect = useCallback((date: string): boolean =>
    (requestMode || !availabilityLoading) && isValidIsoDate(date) && date >= today && (requestMode ||
      !isBlocked(sitterId, date) &&
      !isDateOccupied(sitterId, date) &&
      !(serviceName === "Overnight care" && isDateOccupied(sitterId, followingDate(date))) &&
      !hasBookingDateConflict(bookings, sitterId, date, serviceName === "Overnight care")),
  [availabilityLoading, today, requestMode, isBlocked, sitterId, isDateOccupied, serviceName, bookings]);

  const invalidSelection = !requestMode && !availabilityLoading && selectedDates.some((date) => !canSelect(date));

  for (let day = 1; day <= daysInMonth; day++) {
    const date = localIsoDate(new Date(year, month - 1, day, 12));
    const past = date < today;
    const booked = !requestMode && (isDateOccupied(sitterId, date) ||
      (serviceName === "Overnight care" && isDateOccupied(sitterId, followingDate(date))) ||
      hasBookingDateConflict(bookings, sitterId, date, serviceName === "Overnight care"));
    const blocked = !requestMode && isBlocked(sitterId, date);
    const requestSelected = selectedDates.includes(date) || pendingRequestDates.includes(date);
    const selected = (requestMode ? requestSelected : selectedDates.includes(date)) &&
      (requestMode || !availabilityLoading) && !past && !booked && !blocked;
    const status = requestMode ? past ? "past date" : "can be requested" : availabilityLoading ? "checking availability"
      : booked ? "booked" : blocked ? "unavailable" : "open";

    markedDates[date] = {
      selected: true,
      selectedColor: !requestMode && availabilityLoading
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
      selectedTextColor: !requestMode && availabilityLoading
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
      disableTouchEvent: !requestMode && availabilityLoading || past || booked || blocked,
      accessibilityLabel: `${readableDate(date)}: ${selected ? "selected" : status}`,
    };
  }

  function chooseDate(date: string) {
    if (!isValidIsoDate(date)) {
      setSelectionError("Choose a valid calendar date.");
      return;
    }
    if (!canSelect(date)) return;
    setSelectionError(null);
    if (requestMode) {
      if (serviceName === "Overnight care" || requestSelectionMode === "range") {
        if (!requestRangeStart) {
          setRequestRangeStart(date);
          setPendingRequestDates([date]);
          return;
        }
        if (date < requestRangeStart) {
          setRequestRangeStart(date);
          setPendingRequestDates([date]);
          return;
        }
        const range = datesInRange(requestRangeStart, date);
        if (range.length > maxDates) {
          setSelectionError(`Choose up to ${maxDates} requested dates.`);
          return;
        }
        onChange(range);
        setPendingRequestDates([]);
        setRequestRangeStart(null);
        return;
      }
      if (selectedDates.includes(date)) {
        onChange(selectedDates.filter((selected) => selected !== date));
      } else if (selectedDates.length >= maxDates) {
        setSelectionError(`You can request up to ${maxDates} dates. Clear a date before adding another.`);
      } else {
        onChange([...selectedDates, date].sort());
      }
      return;
    }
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
      setSelectionError(`Choose up to ${maxDates} days.`);
    } else {
      onChange([...current, date].sort());
    }
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.modeLabel}>{requestMode ? "Preferred dates" : "Care dates"}</Text>
      <Text style={styles.help}>{requestMode
        ? "You can request any date from today onward. Pick the dates and times that work for you."
        : serviceName === "Overnight care"
          ? "Choose a check-in date and extend the selection through your check-out."
          : "Select one or more available dates. Tap a selected date again to remove it."}</Text>
      {requestMode && serviceName !== "Overnight care" ? <View style={styles.requestModes}>
        {(["multiple", "range"] as const).map((mode) => <Pressable key={mode}
          accessibilityRole="button" accessibilityState={{ selected: requestSelectionMode === mode }}
          onPress={() => { setRequestSelectionMode(mode); setRequestRangeStart(null); setPendingRequestDates([]); setSelectionError(null); }}
          style={[styles.requestMode, requestSelectionMode === mode && styles.requestModeSelected]}>
          <Text style={[styles.requestModeText, requestSelectionMode === mode && styles.requestModeTextSelected]}>
            {mode === "multiple" ? "Single / Multiple Dates" : "Consecutive Days (Range)"}
          </Text>
        </Pressable>)}
      </View> : null}
      {requestMode && requestSelectionMode === "range" ? <Text style={styles.help}>
        {requestRangeStart
          ? `Start date: ${readableDate(requestRangeStart)}. Choose an end date on the calendar.`
          : selectedDates.length
            ? "Choose a start and end date. A completed range replaces the current selection."
            : "Choose a start date, then an end date. All dates in between will be included."}
      </Text> : null}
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
      {requestMode && serviceName === "Overnight care" ? <Text style={styles.help}>Choose the first and last care night. Check-out is the following day.</Text> : null}
      {requestMode && selectedDates.length ? <View style={styles.selectedDateList}>
        {selectedDates.map((date) => <View key={date} style={styles.selectedDateChip}>
          <Text style={styles.selectedDateText}>{formatShortDate(date)}</Text>
          {serviceName !== "Overnight care" && requestSelectionMode === "multiple" ? <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${readableDate(date)}`}
            onPress={() => onChange(selectedDates.filter((item) => item !== date))}>
            <Ionicons name="close-circle" color={colors.primary} size={18} />
          </Pressable> : null}
        </View>)}
      </View> : null}
      {invalidSelection || selectionError ? <MotionReveal>
        <View accessibilityRole="alert" style={styles.selectionErrorBox}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
          <Text style={styles.selectionError}>{invalidSelection
            ? "Availability changed for a selected date. Remove it and choose another date."
            : selectionError}</Text>
        </View>
      </MotionReveal> : null}
      {!requestMode ? <View style={styles.legend}>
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
      </View> : null}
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

function formatShortDate(value: string) {
  if (!isValidIsoDate(value)) return "dd/mm/yyyy";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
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
  requestModes: { flexDirection: "row", borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill, overflow: "hidden" },
  requestMode: { flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xs },
  requestModeSelected: { backgroundColor: colors.primary },
  requestModeText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 11, textAlign: "center" },
  requestModeTextSelected: { color: colors.textOnPrimary },
  selectionErrorBox: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm,
    padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.errorSoft },
  selectedDateList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  selectedDateChip: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.sm,
    borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  selectedDateText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11 },
  help: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  selectionError: { flex: 1, color: colors.error, fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 18 },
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
