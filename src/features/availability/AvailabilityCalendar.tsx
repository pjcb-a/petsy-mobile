import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { useFeedback } from "@/components/ui/FeedbackProvider";
import { LoadingState } from "@/components/ui/LoadingState";
import { isDateBooked } from "@/features/bookings/bookingDates";
import { useBookings } from "@/features/bookings/BookingStore";
import { CURRENT_SITTER_ID } from "@/features/sitters/localSitter";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useAvailability } from "./AvailabilityStore";
import { calendarTheme } from "./calendarTheme";
import { localIsoDate, readableDate, todayIso } from "./dates";
import { TimeRangeEditor } from "./TimeRangeEditor";
import { formatDatedTimeRange, type TimeRange } from "./timeSlots";

export function AvailabilityCalendar({
  sitterId,
  editable = false,
}: {
  sitterId: string;
  editable?: boolean;
}) {
  const { showFeedback } = useFeedback();
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [focusedDate, setFocusedDate] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [savingTimes, setSavingTimes] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const {
    isReady,
    error,
    isBlocked,
    isDateClosed,
    isDateOccupied,
    getRanges,
    toggleDate,
    setDateRanges,
    retryLoad,
  } = useAvailability();
  const {
    bookings,
    isReady: bookingsReady,
    error: bookingsError,
    retryLoad: retryBookings,
  } = useBookings();
  const remoteSchedule = isBackendConfigured && sitterId !== CURRENT_SITTER_ID;
  const ready = isReady && (remoteSchedule || bookingsReady);
  const now = new Date();
  const month = new Date(
    now.getFullYear(),
    now.getMonth() + monthOffset,
    1,
    12,
  );
  const daysInMonth = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  const today = todayIso();
  const markedDates: NonNullable<CalendarProps["markedDates"]> = {};
  const selectedDate = selectedDates[0] ?? null;
  const selectedBooked = selectedDate
    ? isDateOccupied(sitterId, selectedDate) || (!remoteSchedule && isDateBooked(bookings, sitterId, selectedDate))
    : false;
  const selectedClosed = selectedDate
    ? isDateClosed(sitterId, selectedDate)
    : false;
  const firstRange = selectedDate
    ? getRanges(sitterId, selectedDate)[0]
    : undefined;
  const sharedRange =
    firstRange &&
    selectedDates.every(
      (date) =>
        JSON.stringify(getRanges(sitterId, date)[0]) ===
        JSON.stringify(firstRange),
    )
      ? firstRange
      : null;

  if (ready) {
    for (let day = 1; day <= daysInMonth; day++) {
      const date = localIsoDate(
        new Date(month.getFullYear(), month.getMonth(), day, 12),
      );
      const past = date < today;
      const booked = isDateOccupied(sitterId, date) || (!remoteSchedule && isDateBooked(bookings, sitterId, date));
      const blocked = isBlocked(sitterId, date);
      const status = booked ? "booked" : blocked ? "unavailable" : "open";
      markedDates[date] = {
        selected: true,
        selectedColor: selectedDates.includes(date)
          ? colors.primary
          : past
            ? colors.surfaceMuted
            : booked
              ? colors.successSoft
              : blocked
                ? colors.warningSoft
                : colors.primarySoft,
        selectedTextColor: selectedDates.includes(date)
          ? colors.textOnPrimary
          : past
            ? colors.textMuted
            : booked
              ? colors.success
              : blocked
                ? colors.warning
                : colors.primary,
        disableTouchEvent: !editable || past || booked,
        accessibilityLabel: `${month.toLocaleDateString("en-PH", { month: "long" })} ${day}, ${month.getFullYear()}: ${status}`,
      };
    }
  }

  async function handleToggle(date: string) {
    setActionError(null);
    try {
      await toggleDate(sitterId, date);
    } catch {
      setActionError("That date could not be updated. Try again.");
    }
  }

  async function updateTimes(range: TimeRange, dates = selectedDates) {
    if (dates.length === 0) return;
    setSavingTimes(true);
    setActionError(null);
    try {
      await setDateRanges(sitterId, dates, range);
      showFeedback("Availability times saved.");
    } catch {
      setActionError("Available times could not be updated. Try again.");
    } finally {
      setSavingTimes(false);
    }
  }

  function chooseDate(date: string) {
    if (!editable || date < today || isDateOccupied(sitterId, date) || isDateBooked(bookings, sitterId, date)) return;
    setFocusedDate(date);
    if (selectedDates.includes(date)) {
      setSelectedDates((current) => current.filter((item) => item !== date));
      if (editingDate === date) setEditingDate(null);
    } else {
      setSelectedDates((current) => [...current, date].sort());
    }
    setActionError(null);
  }

  function chooseWeek() {
    if (!focusedDate) return;
    const [year, monthNumber, day] = focusedDate.split("-").map(Number);
    const date = new Date(year, monthNumber - 1, day, 12);
    date.setDate(date.getDate() - date.getDay());
    const week = Array.from({ length: 7 }, (_, offset) => {
      const item = new Date(date);
      item.setDate(item.getDate() + offset);
      return localIsoDate(item);
    }).filter(
      (item) => item >= today && !isDateOccupied(sitterId, item) && !isDateBooked(bookings, sitterId, item),
    );
    setSelectedDates((current) => [...new Set([...current, ...week])].sort());
  }

  function chooseMonth() {
    const dates = Array.from({ length: daysInMonth }, (_, index) =>
      localIsoDate(new Date(month.getFullYear(), month.getMonth(), index + 1, 12)),
    ).filter((date) => date >= today && !isDateOccupied(sitterId, date) && !isDateBooked(bookings, sitterId, date));
    setSelectedDates((current) => [...new Set([...current, ...dates])].sort());
  }

  return (
    <View style={styles.container}>
      {!ready && !error && (remoteSchedule || !bookingsError) && (
        <LoadingState label="Loading availability…" compact />
      )}
      {error && (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void retryLoad();
            }}
          >
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      )}
      {!remoteSchedule && bookingsError && (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            Booked dates could not be loaded.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void retryBookings();
            }}
          >
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      )}
      {actionError && (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {actionError}
        </Text>
      )}
      {ready && (
        <>
          <Calendar
            initialDate={localIsoDate(month)}
            minDate={today}
            markedDates={markedDates}
            onDayPress={editable ? (day) => chooseDate(day.dateString) : undefined}
            onMonthChange={(date) => {
              setMonthOffset(
                (date.year - now.getFullYear()) * 12 +
                  date.month -
                  now.getMonth() -
                  1,
              );
              setSelectedDates([]);
              setFocusedDate(null);
              setEditingDate(null);
            }}
            disableArrowLeft={monthOffset === 0}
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
              <View style={styles.blockedDot} />
              <Text style={styles.legendText}>Unavailable</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.bookedDot} />
              <Text style={styles.legendText}>Booked</Text>
            </View>
          </View>
          <Text style={styles.note}>
            {editable
              ? "Tap dates to edit, or select a week or month. Booked dates cannot be changed."
              : "This calendar is a preview. Use the request button below to choose care dates."}
          </Text>
          {isBackendConfigured ? <Pressable
            accessibilityRole="button"
            onPress={() => { void retryLoad(); }}
            style={styles.editButton}
          ><Text style={styles.editButtonText}>Refresh calendar</Text></Pressable> : null}
          {editable ? (
            <View style={styles.legend}>
              <Pressable accessibilityRole="button" onPress={chooseMonth} style={styles.editButton}>
                <Text style={styles.editButtonText}>Select this month</Text>
              </Pressable>
              {selectedDate ? <Pressable
                accessibilityRole="button"
                onPress={chooseWeek}
                style={styles.editButton}
              >
                <Text style={styles.editButtonText}>Select this week</Text>
              </Pressable> : null}
              {selectedDates.length > 0 ? <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSelectedDates([]);
                  setFocusedDate(null);
                  setEditingDate(null);
                }}
                style={styles.editButton}
              >
                <Text style={styles.editButtonText}>Clear selection</Text>
              </Pressable> : null}
            </View>
          ) : null}
          {editable && selectedDates.length > 0 ? (
            <View style={styles.timeEditor}>
              <Text style={styles.editorTitle}>
                {selectedDates.length} selected{" "}
                {selectedDates.length === 1 ? "date" : "dates"}
              </Text>
              {selectedDates.map((date) => (
                <View key={date} style={styles.dateRow}>
                  <Text style={styles.editorTitle}>{readableDate(date)}</Text>
                  <Text style={styles.note}>
                    {isDateClosed(sitterId, date) ? "Unavailable · " : ""}
                    {getRanges(sitterId, date).length
                      ? getRanges(sitterId, date)
                          .map((range) => formatDatedTimeRange(date, range))
                          .join(" · ")
                      : "No saved hours"}
                  </Text>
                  {editable ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        setEditingDate(editingDate === date ? null : date)
                      }
                      style={styles.editButton}
                    >
                      <Text style={styles.editButtonText}>
                        {editingDate === date
                          ? "Close day editor"
                          : "Adjust this day"}
                      </Text>
                    </Pressable>
                  ) : null}
                  {editable && editingDate === date ? (
                    <TimeRangeEditor
                      key={`${date}-${JSON.stringify(getRanges(sitterId, date)[0] ?? null)}`}
                      value={getRanges(sitterId, date)[0] ?? null}
                      disabled={savingTimes}
                      onSave={(range) => {
                        void updateTimes(range, [date]);
                      }}
                    />
                  ) : null}
                </View>
              ))}
              {editable &&
              selectedDates.length === 1 &&
              !selectedBooked &&
              firstRange ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void handleToggle(selectedDate);
                  }}
                  style={styles.editButton}
                >
                  <Text style={styles.editButtonText}>
                    {selectedClosed
                      ? "Mark date open"
                      : "Mark date unavailable"}
                  </Text>
                </Pressable>
              ) : null}
              {editable ? (
                <View style={styles.timeSection}>
                  <Text style={styles.editorTitle}>
                    Apply one time range to selected dates
                  </Text>
                  <TimeRangeEditor
                    key={`${selectedDates.join(",")}-${JSON.stringify(sharedRange)}`}
                    value={sharedRange}
                    disabled={savingTimes}
                    onSave={(range) => {
                      void updateTimes(range);
                    }}
                  />
                  {savingTimes ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    gap: spacing.md,
  },
  loading: { marginVertical: spacing.md },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  openDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  blockedDot: {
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
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.success,
  },
  legendText: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  note: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  errorBox: {
    padding: spacing.md,
    backgroundColor: colors.errorSoft,
    borderRadius: radius.input,
    gap: spacing.sm,
  },
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  retry: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
  timeEditor: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.input,
    backgroundColor: colors.primarySoft,
  },
  editorTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  editButton: {
    minHeight: 44,
    alignSelf: "flex-start",
    justifyContent: "center",
  },
  editButtonText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  timeSection: { gap: spacing.sm },
  dateRow: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
