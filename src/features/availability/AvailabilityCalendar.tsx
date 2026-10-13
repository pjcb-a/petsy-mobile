import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { isDateBooked } from "@/features/bookings/bookingDates";
import { useBookings } from "@/features/bookings/BookingStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useAvailability } from "./AvailabilityStore";
import { TimeSlotSelector } from "./TimeSlotSelector";
import { calendarTheme } from "./calendarTheme";
import { localIsoDate, readableDate, todayIso } from "./dates";

export function AvailabilityCalendar({ sitterId, editable = false }: { sitterId: string; editable?: boolean }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [savingTimes, setSavingTimes] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const { isReady, error, isBlocked, isDateClosed, getConfiguredTimeSlots, toggleDate, setTimeSlots, retryLoad } = useAvailability();
  const { bookings, isReady: bookingsReady, error: bookingsError, retryLoad: retryBookings } = useBookings();
  const ready = isReady && bookingsReady;
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1, 12);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = todayIso();
  const markedDates: NonNullable<CalendarProps["markedDates"]> = {};
  const selectedBooked = selectedDate ? isDateBooked(bookings, sitterId, selectedDate) : false;
  const selectedBlocked = selectedDate ? isBlocked(sitterId, selectedDate) : false;
  const selectedClosed = selectedDate ? isDateClosed(sitterId, selectedDate) : false;
  const selectedTimes = selectedDate ? getConfiguredTimeSlots(sitterId, selectedDate) : [];

  if (ready) {
    for (let day = 1; day <= daysInMonth; day++) {
      const date = localIsoDate(new Date(month.getFullYear(), month.getMonth(), day, 12));
      const past = date < today;
      const booked = isDateBooked(bookings, sitterId, date);
      const blocked = isBlocked(sitterId, date);
      const status = booked ? "booked" : blocked ? "unavailable" : "open";
      markedDates[date] = {
        selected: true,
        selectedColor: past ? colors.surfaceMuted : booked ? colors.successSoft : blocked ? colors.warningSoft : colors.primarySoft,
        selectedTextColor: past ? colors.textMuted : booked ? colors.success : blocked ? colors.warning : colors.primary,
        disableTouchEvent: !editable || past,
        accessibilityLabel: `${month.toLocaleDateString("en-PH", { month: "long" })} ${day}, ${month.getFullYear()}: ${status}`,
      };
    }
  }

  async function handleToggle(date: string) {
    setActionError(null);
    try { await toggleDate(sitterId, date); }
    catch { setActionError("That date could not be updated. Try again."); }
  }

  async function updateTimes(slots: string[]) {
    if (!selectedDate) return;
    setSavingTimes(true);
    setActionError(null);
    try {
      await setTimeSlots(sitterId, selectedDate, slots);
    } catch {
      setActionError("Available times could not be updated. Try again.");
    } finally {
      setSavingTimes(false);
    }
  }

  return (
    <View style={styles.container}>
      {!ready && !error && !bookingsError && <ActivityIndicator color={colors.primary} style={styles.loading} />}
      {error && (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => { void retryLoad(); }}><Text style={styles.retry}>Try again</Text></Pressable>
        </View>
      )}
      {bookingsError && (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.errorText}>Booked dates could not be loaded.</Text>
          <Pressable accessibilityRole="button" onPress={() => { void retryBookings(); }}><Text style={styles.retry}>Try again</Text></Pressable>
        </View>
      )}
      {actionError && <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text>}
      {ready && <>
        <Calendar
          initialDate={localIsoDate(month)}
          minDate={today}
          markedDates={markedDates}
          onDayPress={(day) => {
            if (!editable || day.dateString < today) return;
            setSelectedDate(day.dateString);
            setActionError(null);
          }}
          onMonthChange={(date) => {
            setMonthOffset((date.year - now.getFullYear()) * 12 + date.month - now.getMonth() - 1);
            setSelectedDate(null);
          }}
          disableArrowLeft={monthOffset === 0}
          disableAllTouchEventsForDisabledDays
          hideExtraDays
          theme={calendarTheme}
        />
        <View style={styles.legend}>
          <View style={styles.legendItem}><View style={styles.openDot} /><Text style={styles.legendText}>Open</Text></View>
          <View style={styles.legendItem}><View style={styles.blockedDot} /><Text style={styles.legendText}>Unavailable</Text></View>
          <View style={styles.legendItem}><View style={styles.bookedDot} /><Text style={styles.legendText}>Booked</Text></View>
        </View>
        <Text style={styles.note}>{editable ? "Tap a date to set its availability and times." : "Availability is a planning guide until a sitter confirms your request."}</Text>
        {editable && selectedDate ? (
          <View style={styles.timeEditor}>
            <Text style={styles.editorTitle}>{readableDate(selectedDate)}</Text>
            <Text style={styles.note}>{selectedBooked ? "This date is booked and cannot be changed." : selectedClosed ? "Marked unavailable" : selectedBlocked ? "Choose a time slot to make this date available." : "Open for requests"}</Text>
            {!selectedBooked ? (
              <Pressable accessibilityRole="button" onPress={() => { void handleToggle(selectedDate); }} style={styles.editButton}>
                <Text style={styles.editButtonText}>{selectedClosed ? "Mark date open" : "Mark date unavailable"}</Text>
              </Pressable>
            ) : null}
            {!selectedBooked ? (
              <View style={styles.timeSection}>
                <Text style={styles.editorTitle}>Available times</Text>
                <Text style={styles.note}>{selectedClosed ? "Choose slots, then mark this date open." : "Selected slots are available for booking. Clear all slots to make this date unavailable."}</Text>
                <TimeSlotSelector key={selectedDate} selected={selectedTimes} disabled={savingTimes} onChange={(slots) => { void updateTimes(slots); }} />
                {savingTimes ? <ActivityIndicator color={colors.primary} /> : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.md, gap: spacing.md },
  loading: { marginVertical: spacing.md },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  openDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary },
  blockedDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warning },
  bookedDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.successSoft, borderWidth: 1, borderColor: colors.success },
  legendText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  note: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  errorBox: { padding: spacing.md, backgroundColor: colors.errorSoft, borderRadius: radius.input, gap: spacing.sm },
  errorText: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 12 },
  retry: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
  timeEditor: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.primarySoft },
  editorTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  editButton: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center" },
  editButtonText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  timeSection: { gap: spacing.sm },
});
