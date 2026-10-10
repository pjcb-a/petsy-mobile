import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar, type CalendarProps } from "react-native-calendars";

import { isDateBooked } from "@/features/bookings/bookingDates";
import { useBookings } from "@/features/bookings/BookingStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useAvailability } from "./AvailabilityStore";
import { calendarTheme } from "./calendarTheme";
import { localIsoDate, todayIso } from "./dates";

export function AvailabilityCalendar({ sitterId, editable = false }: { sitterId: string; editable?: boolean }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const { isReady, error, isBlocked, toggleDate, retryLoad } = useAvailability();
  const { bookings, isReady: bookingsReady, error: bookingsError, retryLoad: retryBookings } = useBookings();
  const ready = isReady && bookingsReady;
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1, 12);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = todayIso();
  const markedDates: NonNullable<CalendarProps["markedDates"]> = {};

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
        disableTouchEvent: !editable || past || booked,
        accessibilityLabel: `${month.toLocaleDateString("en-PH", { month: "long" })} ${day}, ${month.getFullYear()}: ${status}`,
      };
    }
  }

  async function handleToggle(date: string) {
    setActionError(null);
    try { await toggleDate(sitterId, date); }
    catch { setActionError("That date could not be updated. Try again."); }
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
            if (!editable || day.dateString < today || isDateBooked(bookings, sitterId, day.dateString)) return;
            void handleToggle(day.dateString);
          }}
          onMonthChange={(date) => setMonthOffset((date.year - now.getFullYear()) * 12 + date.month - now.getMonth() - 1)}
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
        <Text style={styles.note}>{editable ? "Tap a date to change your availability." : "Availability is a planning guide until a sitter confirms your request."}</Text>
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
});
