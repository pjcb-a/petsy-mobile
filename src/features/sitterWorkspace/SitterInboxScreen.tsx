import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { LoadingState } from "@/components/ui/LoadingState";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAvailability } from "@/features/availability/AvailabilityStore";
import { datesInRange, localIsoDate, todayIso } from "@/features/availability/dates";
import { minuteOf } from "@/features/availability/timeSlots";
import { hasBookingDateConflict } from "@/features/bookings/bookingDates";
import { useBookings } from "@/features/bookings/BookingStore";
import { ratingSummary } from "@/features/bookings/ratings";
import { useRole } from "@/features/roles/RoleStore";
import { exceedsKnownCapacity } from "@/features/sitters/model";
import { isBackendConfigured } from "@/lib/backendConfig";
import { useSitters } from "@/features/sitters/useSitters";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { InboxBookingCard } from "./InboxBookingCard";

function followingDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + 1, 12));
}

export function SitterInboxScreen() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { showFeedback } = useFeedback();
  const {
    bookings,
    isReady,
    error,
    syncError,
    retryLoad,
    getCurrentBookings,
    respondToBooking,
  } = useBookings();
  const {
    isReady: availabilityReady,
    error: availabilityError,
    isBlocked,
    getBookableTimes,
    getRanges,
    getDateAvailability,
    retryLoad: retryAvailability,
  } = useAvailability();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [view, setView] = useState<"requests" | "upcoming" | "history">("requests");
  const [actionError, setActionError] = useState<{ id: string; message: string } | null>(null);
  const { activeSitterId } = useRole();
  const sitter = useSitters().find((item) => item.id === activeSitterId);
  const rating = ratingSummary(bookings, activeSitterId);
  const incoming = bookings
    .filter(
      (booking) =>
        booking.sitterId === activeSitterId && booking.status !== "draft",
    )
    .sort(
      (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
    );
  const requests = incoming.filter((booking) => booking.status === "pending");
  const upcoming = incoming.filter((booking) => booking.status === "accepted" &&
    booking.dates.some((date) => date >= todayIso())).sort((a, b) => a.dates[0].localeCompare(b.dates[0]));
  const history = incoming.filter((booking) => ["completed", "declined", "cancelled"].includes(booking.status) ||
    booking.status === "accepted" && booking.dates.every((date) => date < todayIso()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const visibleBookings = view === "requests" ? requests : view === "upcoming" ? upcoming : history;

  async function handleRespond(id: string, status: "accepted" | "declined") {
    const fail = (message: string) => setActionError({ id, message });
    setBusyId(id);
    setActionError(null);
    try {
      if (isBackendConfigured) {
        await respondToBooking(id, status);
        await retryAvailability();
        showFeedback(status === "accepted" ? "Request accepted." : "Request declined.");
        return;
      }
      if (status === "accepted") {
        if (!sitter || sitter.providerClassification !== "independent") {
          fail("Organization requests require an approved provider response process.");
          return;
        }
        const [availabilityLoaded, bookingsLoaded] = await Promise.all([
          retryAvailability(),
          retryLoad(),
        ]);
        if (!availabilityLoaded || !bookingsLoaded) {
          fail(
            "Current availability or bookings could not be refreshed. Try again.",
          );
          return;
        }
        const currentBookings = getCurrentBookings();
        const booking = currentBookings.find((item) => item.id === id);
        if (!booking || !availabilityReady) {
          fail(
            "Availability is not ready. Try loading it again before accepting.",
          );
          return;
        }
        if (
          !sitter?.services.some(
            (service) => service.name === booking.serviceName,
          ) ||
          exceedsKnownCapacity(sitter, booking.petCount)
        ) {
          fail(
            "This request no longer matches your services or pet capacity. Review your listing before accepting.",
          );
          return;
        }
        if (
          booking.serviceName === "Overnight care" &&
          booking.dates.length > sitter.longStayNights
        ) {
          fail(
            "This request has more nights than the limit on your listing.",
          );
          return;
        }
        if (
          booking.dates.some(
            (date) => {
              const time = booking.timePreferences?.[date] ?? booking.timePreference;
              return (
                (!booking.overnightStay && isBlocked(booking.sitterId, date)) ||
                hasBookingDateConflict(
                  currentBookings,
                  booking.sitterId,
                  date,
                  booking.serviceName === "Overnight care" ||
                    (!!time && minuteOf(time) + (booking.serviceDurationMinutes ?? 60) > 1440),
                  id,
                )
              );
            },
          )
        ) {
          fail(
            "These dates are unavailable or already booked. Ask the owner to choose another date.",
          );
          return;
        }
        if (
          !booking.timePreference ||
          booking.dates.some(
            (date) =>
              !getBookableTimes(
                booking.sitterId,
                date,
                booking.serviceName,
              ).includes(booking.timePreferences?.[date] ?? booking.timePreference),
          )
        ) {
          fail(
            "The requested time no longer fits your saved availability. Ask the owner to choose another time.",
          );
          return;
        }
        if (
          booking.serviceName === "Overnight care" &&
          booking.overnightStay &&
          (!booking.checkOutTime || datesInRange(booking.dates[0], booking.dates.at(-1)!).length !==
            booking.dates.length ||
            getDateAvailability(booking.sitterId, followingDate(booking.dates.at(-1)!)).mode === "closed" ||
            (() => {
              const config = sitter.services.find((service) => service.name === "Overnight care")
                ?.scheduling?.overnightAvailability;
              return config ? booking.checkOutTime < config.checkOut.start ||
                booking.checkOutTime > config.checkOut.end
                : booking.dates.some((date) => !getRanges(booking.sitterId, date).some((range) =>
                  range.overnight && range.start === booking.timePreference &&
                  range.end === booking.checkOutTime));
            })())
        ) {
          fail("The overnight stay no longer fits your check-in or check-out availability.");
          return;
        }
        if (
          booking.serviceName === "Overnight care" && !booking.overnightStay &&
          (booking.timeEnd || booking.timeEnds) &&
          booking.dates.some(
            (date) =>
              !getRanges(booking.sitterId, date).some(
                (range) =>
                  range.overnight &&
                  range.start === (booking.timePreferences?.[date] ?? booking.timePreference) &&
                  range.end === (booking.timeEnds?.[date] ?? booking.timeEnd),
              ),
          )
        ) {
          fail(
            "The overnight end time no longer fits your saved availability. Ask the owner to choose another time.",
          );
          return;
        }
      }
      await respondToBooking(id, status);
      showFeedback(status === "accepted" ? "Request accepted." : "Request declined.");
    } catch (error) {
      fail(error instanceof Error ? error.message : "The response could not be saved. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <FlatList
        data={isReady ? visibleBookings : []}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>Bookings</Text>
            <Text style={styles.profileSelectText}>{sitter?.name ?? "Your sitter profile"}</Text>
            <Text style={styles.subtitle}>
              {rating ? `★ ${rating.average.toFixed(1)} · ${rating.count} ${rating.count === 1 ? "rating" : "ratings"}` : "No provider ratings yet"}
            </Text>
            <View style={styles.filters}>
              {(["requests", "upcoming", "history"] as const).map((option) => <Pressable key={option}
                accessibilityRole="button" accessibilityState={{ selected: view === option }}
                onPress={() => setView(option)} style={[styles.filter, view === option && styles.filterSelected]}>
                <Text style={view === option ? styles.filterTextSelected : styles.filterText}>
                  {option === "requests" ? `Requests (${requests.length})` :
                    option === "upcoming" ? `Upcoming (${upcoming.length})` : `History (${history.length})`}
                </Text>
              </Pressable>)}
            </View>
            {isBackendConfigured ? <Pressable accessibilityRole="button"
              onPress={() => { void retryLoad(); }} style={styles.refresh}>
              <Ionicons name="refresh-outline" color={colors.primary} size={16} />
              <Text style={styles.retryText}>Refresh requests</Text>
            </Pressable> : null}
            {syncError ? <Text accessibilityRole="alert" style={styles.errorText}>{syncError}</Text> : null}
            {sitter?.providerClassification !== "organization" && availabilityError && (
              <View style={styles.retryRow}>
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {availabilityError}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void retryAvailability();
                  }}
                >
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          error ? (
            <View style={styles.empty}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {error}
              </Text>
              <PrimaryButton
                label="Try again"
                onPress={() => {
                  void retryLoad();
                }}
              />
            </View>
          ) : !isReady ? (
            <LoadingState label="Loading requests…" />
          ) : (
            <EmptyState icon="mail-open-outline"
              title={view === "requests" ? "No requests awaiting response" :
                view === "upcoming" ? "No upcoming bookings" : "No booking history yet"}
              description={isBackendConfigured
                ? view === "requests" ? "New requests will appear here when a pet owner asks for care."
                  : view === "upcoming" ? "Confirmed future care will appear here." : "Past bookings will appear here."
                : "Booking requests recorded on this device appear here."} />
          )
        }
        renderItem={({ item }) => (
          <InboxBookingCard
            booking={item}
            busy={busyId !== null}
            responseError={actionError?.id === item.id ? actionError.message : undefined}
            onRespond={(status) => {
              void handleRespond(item.id, status);
            }}
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  header: { gap: spacing.sm, marginBottom: spacing.xl },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  filter: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.md,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface },
  filterSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  filterText: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
  filterTextSelected: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
  profileSelectText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29 },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  separator: { height: spacing.md },
  empty: {
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  retryRow: { gap: spacing.sm },
  refresh: { flexDirection: "row", alignSelf: "flex-start", alignItems: "center", minHeight: 44, gap: spacing.xs },
  retryText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
});
