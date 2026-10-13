import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { isDateBooked } from "@/features/bookings/bookingDates";
import { useBookings } from "@/features/bookings/BookingStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { isValidTimeSlot, useAvailability } from "./AvailabilityStore";
import { calendarTheme } from "./calendarTheme";
import { localIsoDate, readableDate, todayIso } from "./dates";

export function AvailabilityCalendar({ sitterId, editable = false }: { sitterId: string; editable?: boolean }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [timeDraft, setTimeDraft] = useState("");
  const [savingTimes, setSavingTimes] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const { isReady, error, isBlocked, getTimeSlots, toggleDate, setTimeSlots, retryLoad } = useAvailability();
  const { bookings, isReady: bookingsReady, error: bookingsError, retryLoad: retryBookings } = useBookings();
  const ready = isReady && bookingsReady;
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1, 12);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = todayIso();
  const markedDates: NonNullable<CalendarProps["markedDates"]> = {};
  const selectedBooked = selectedDate ? isDateBooked(bookings, sitterId, selectedDate) : false;
  const selectedBlocked = selectedDate ? isBlocked(sitterId, selectedDate) : false;
  const selectedTimes = selectedDate ? getTimeSlots(sitterId, selectedDate) : [];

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
      setTimeDraft("");
    } catch {
      setActionError("Available times could not be updated. Try again.");
    } finally {
      setSavingTimes(false);
    }
  }

  function addTime() {
    const time = timeDraft.trim();
    if (!isValidTimeSlot(time)) {
      setActionError("Enter a time in 24-hour HH:MM format, such as 09:00.");
      return;
    }
    if (selectedTimes.includes(time)) {
      setActionError("That time is already listed for this date.");
      return;
    }
    void updateTimes([...selectedTimes, time]);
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
            setTimeDraft("");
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
            <Text style={styles.note}>{selectedBooked ? "This date is booked and cannot be changed." : selectedBlocked ? "Unavailable" : "Open for requests"}</Text>
            {!selectedBooked ? (
              <Pressable accessibilityRole="button" onPress={() => { void handleToggle(selectedDate); }} style={styles.editButton}>
                <Text style={styles.editButtonText}>{selectedBlocked ? "Mark date open" : "Mark date unavailable"}</Text>
              </Pressable>
            ) : null}
            {!selectedBooked && !selectedBlocked ? (
              <View style={styles.timeSection}>
                <Text style={styles.editorTitle}>Available times</Text>
                {selectedTimes.length > 0 ? (
                  <View style={styles.timeList}>
                    {selectedTimes.map((time) => (
                      <Pressable key={time} accessibilityLabel={`Remove ${time}`} accessibilityRole="button" disabled={savingTimes} onPress={() => { void updateTimes(selectedTimes.filter((slot) => slot !== time)); }} style={styles.timeChip}>
                        <Text style={styles.timeChipText}>{time}  ×</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : <Text style={styles.note}>No times set for this date.</Text>}
                <View style={styles.timeEntry}>
                  <TextInput accessibilityLabel="Available time in 24-hour format" autoCapitalize="none" keyboardType="numbers-and-punctuation" maxLength={5} onChangeText={setTimeDraft} placeholder="09:00" placeholderTextColor={colors.textMuted} style={styles.timeInput} value={timeDraft} />
                  <Pressable accessibilityRole="button" disabled={savingTimes} onPress={addTime} style={styles.addButton}><Text style={styles.addButtonText}>Add time</Text></Pressable>
                </View>
                <Text style={styles.note}>Use 24-hour time, such as 09:00 or 18:30.</Text>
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
  timeList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  timeChip: { minHeight: 44, justifyContent: "center", borderRadius: radius.input, paddingHorizontal: spacing.md, backgroundColor: colors.surface },
  timeChipText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  timeEntry: { flexDirection: "row", gap: spacing.sm },
  timeInput: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, paddingHorizontal: spacing.md, color: colors.text, backgroundColor: colors.surface, fontFamily: fontFamily.regular },
  addButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.input, backgroundColor: colors.primary },
  addButtonText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 13 },
});
