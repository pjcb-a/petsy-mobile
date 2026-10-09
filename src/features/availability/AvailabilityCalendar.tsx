import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";
import { isDateBooked } from "@/features/bookings/bookingDates";
import { useBookings } from "@/features/bookings/BookingStore";

import { useAvailability } from "./AvailabilityStore";
import { localIsoDate, todayIso } from "./dates";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function AvailabilityCalendar({ sitterId, editable = false }: { sitterId: string; editable?: boolean }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const { isReady, error, isBlocked, toggleDate, retryLoad } = useAvailability();
  const { bookings, isReady: bookingsReady, error: bookingsError, retryLoad: retryBookings } = useBookings();
  const ready = isReady && bookingsReady;
  const month = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1, 12);
  }, [monthOffset]);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = month.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = [...Array<null>(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];

  async function handleToggle(date: string) {
    setActionError(null);
    try { await toggleDate(sitterId, date); }
    catch { setActionError("That date could not be updated. Try again."); }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityLabel="Previous month" accessibilityRole="button" disabled={monthOffset === 0} onPress={() => setMonthOffset((value) => value - 1)} style={styles.monthButton}>
          <Ionicons name="chevron-back" size={20} color={monthOffset === 0 ? colors.borderStrong : colors.primary} />
        </Pressable>
        <Text style={styles.monthTitle}>{month.toLocaleDateString("en-PH", { month: "long", year: "numeric" })}</Text>
        <Pressable accessibilityLabel="Next month" accessibilityRole="button" onPress={() => setMonthOffset((value) => value + 1)} style={styles.monthButton}>
          <Ionicons name="chevron-forward" size={20} color={colors.primary} />
        </Pressable>
      </View>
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
      {ready && <><View style={styles.grid}>
        {WEEKDAYS.map((day, index) => <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>)}
        {cells.map((day, index) => {
          if (day === null) return <View key={`blank-${index}`} style={styles.dayCell} />;
          const date = localIsoDate(new Date(year, monthIndex, day, 12));
          const past = date < todayIso();
          const blocked = isBlocked(sitterId, date);
          const booked = isDateBooked(bookings, sitterId, date);
          return (
            <View key={date} style={styles.dayCell}>
              <Pressable
                accessibilityLabel={`${month.toLocaleDateString("en-PH", { month: "long" })} ${day}, ${year}: ${booked ? "booked" : blocked ? "unavailable" : "open"}`}
                accessibilityRole="button"
                accessibilityState={{ disabled: !editable || past || booked, selected: blocked || booked }}
                disabled={!editable || past || booked}
                onPress={() => { void handleToggle(date); }}
                style={({ pressed }) => [styles.dayButton, blocked && styles.blockedDay, booked && styles.bookedDay, past && styles.pastDay, pressed && styles.pressed]}
              >
                <Text style={[styles.dayText, blocked && styles.blockedText, booked && styles.bookedText, past && styles.pastText]}>{day}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}><View style={styles.openDot} /><Text style={styles.legendText}>Open</Text></View>
        <View style={styles.legendItem}><View style={styles.blockedDot} /><Text style={styles.legendText}>Unavailable</Text></View>
        <View style={styles.legendItem}><View style={styles.bookedDot} /><Text style={styles.legendText}>Booked</Text></View>
      </View>
      <Text style={styles.note}>{editable ? "Tap a date to change your availability." : "Availability is a planning guide until a sitter confirms your request."}</Text></>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.md, gap: spacing.md },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  monthButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  monthTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  loading: { marginVertical: spacing.md },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  weekday: { width: "14.2857%", textAlign: "center", color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12, paddingVertical: spacing.sm },
  dayCell: { width: "14.2857%", alignItems: "center", paddingVertical: 2 },
  dayButton: { width: "100%", maxWidth: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  blockedDay: { backgroundColor: colors.warningSoft },
  bookedDay: { backgroundColor: colors.successSoft },
  pastDay: { backgroundColor: colors.surfaceMuted },
  pressed: { opacity: 0.7 },
  dayText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  blockedText: { color: colors.warning },
  bookedText: { color: colors.success },
  pastText: { color: colors.textMuted },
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
