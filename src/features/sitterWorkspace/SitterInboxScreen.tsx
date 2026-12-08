import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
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
import {
  formatBookingDates,
  hasBookingDateConflict,
} from "@/features/bookings/bookingDates";
import { formatBookingPets } from "@/features/bookings/bookingPets";
import { BookingStatusBadge } from "@/features/bookings/BookingStatusBadge";
import { useBookings, type Booking, type BookingQuote } from "@/features/bookings/BookingStore";
import { bookingScheduleLines, formatBookingTime } from "@/features/bookings/bookingTime";
import { bookingPriceSummary } from "@/features/bookings/bookingPricing";
import { BookingPriceBreakdown } from "@/features/bookings/BookingPriceBreakdown";
import { ratingSummary } from "@/features/bookings/ratings";
import { useRole } from "@/features/roles/RoleStore";
import { exceedsKnownCapacity, formatPeso, serviceDurationLabel } from "@/features/sitters/model";
import { isBackendConfigured } from "@/lib/backendConfig";
import { useSitters } from "@/features/sitters/useSitters";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

function followingDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + 1, 12));
}

function IncomingCard({
  booking,
  onRespond,
  busy,
}: {
  booking: Booking;
  onRespond: (status: "accepted" | "declined") => void;
  busy: boolean;
}) {
  const priceSummary = bookingPriceSummary(booking);
  const { getBookingQuotes, createBookingQuote } = useBookings();
  const [quotes, setQuotes] = useState<BookingQuote[]>([]);
  const [editingQuote, setEditingQuote] = useState(false);
  const [quoteDates, setQuoteDates] = useState(booking.dates.join(", "));
  const [quoteTime, setQuoteTime] = useState(booking.timePreference);
  const [extraLabel, setExtraLabel] = useState("");
  const [extraAmount, setExtraAmount] = useState("");
  const [adjustmentKind, setAdjustmentKind] = useState<"custom" | "discount">("custom");
  const [quoteNote, setQuoteNote] = useState("");
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  useEffect(() => {
    if (isBackendConfigured) void getBookingQuotes(booking.id).then(setQuotes).catch(() => setQuotes([]));
  }, [booking.id, getBookingQuotes]);
  const latestQuote = quotes.at(-1);
  const ownerApproved = latestQuote?.responses?.at(-1)?.action === "approved";
  const [confirming, setConfirming] = useState<"accepted" | "declined" | null>(
    null,
  );
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.ownerCopy}>
          <Text style={styles.ownerName}>{booking.ownerName}</Text>
          <Text style={styles.service}>
            {booking.serviceName} · {booking.petCount}{" "}
            {booking.petCount === 1 ? "pet" : "pets"}
          </Text>
        </View>
        <BookingStatusBadge status={booking.status} />
      </View>
      <Text style={styles.dates}>{formatBookingDates(booking.dates, booking.overnightStay)}</Text>
      {booking.servicePrice !== undefined && booking.serviceUnit ? <Text style={styles.detail}>
        Provider listed rate: {formatPeso(booking.servicePrice)} /{booking.serviceUnit}
      </Text> : null}
      {booking.serviceDurationMinutes ? <Text style={styles.detail}>
        Requested service duration: {serviceDurationLabel(booking.serviceDurationMinutes)}
      </Text> : null}
      {booking.requestedAddOns?.length ? <View style={styles.infoBox}>
        <Text style={styles.infoText}>Owner requested extras (listed rates; confirm final charges in the quotation):{"\n"}
          {booking.requestedAddOns.map((addOn) => `${addOn.name} · ${formatPeso(addOn.price)}`).join("\n")}
        </Text>
      </View> : null}
      {booking.status === "cancelled" ? (
        <Text style={styles.detail}>The owner cancelled this request.</Text>
      ) : null}
      {booking.ownerAddress ? (
        <Text style={styles.detail}>Care address: {booking.ownerAddress}</Text>
      ) : null}
      <Text style={styles.detail}>
        {formatBookingPets(booking.pets, booking.petDetails)}
      </Text>
      <View style={styles.infoBox}>
        <Ionicons
          name="mail-outline"
          size={18}
          color={colors.primary}
        />
        <Text style={styles.infoText}>
          {booking.ownerContact.includes("@") ? "Email" : "Contact"}:{" "}
          {booking.ownerContact}
        </Text>
      </View>
      {booking.timePreference ? booking.overnightStay || booking.timePreferences || (booking.scheduleEntries?.length ?? 0) > 1
        ? bookingScheduleLines(booking).map((line, index) =>
          <Text key={`${booking.id}-${index}`} style={styles.detail}>{line}</Text>)
        : <Text style={styles.detail}>Preferred time: {formatBookingTime(booking)}</Text> : null}
      {priceSummary && !booking.pricingSnapshot ? <Text style={styles.detail}>
        Estimated total for {priceSummary.appointments} {booking.overnightStay ? priceSummary.appointments === 1 ? "night" : "nights" : priceSummary.appointments === 1 ? "appointment" : "appointments"}: {formatPeso(priceSummary.total)}
      </Text> : null}
      <BookingPriceBreakdown booking={booking} />
      {booking.status === "pending" && isBackendConfigured ? <View style={styles.quoteBox}>
        {latestQuote ? <>
          <Text style={styles.quoteTitle}>Quotation v{latestQuote.version}: {formatPeso(latestQuote.totalCentavos / 100)}</Text>
          <Text style={styles.detail}>{latestQuote.lineItems.map((item) => `${item.label} ${formatPeso(item.amountCentavos / 100)}`).join(" · ")}</Text>
          <Text style={styles.detail}>{ownerApproved ? "Customer approved this quotation and schedule. Confirm the booking to proceed." : "Waiting for customer approval of the current quotation and schedule."}</Text>
        </> : <Text style={styles.detail}>Prepare a schedule and itemized quotation for the customer to review.</Text>}
        {editingQuote ? <>
          <Text style={styles.label}>Proposed dates (YYYY-MM-DD, comma separated)</Text>
          <TextInput accessibilityLabel="Proposed dates" value={quoteDates} onChangeText={setQuoteDates} style={styles.quoteInput} />
          <Text style={styles.label}>Preferred time (HH:MM)</Text>
          <TextInput accessibilityLabel="Proposed time" value={quoteTime} onChangeText={setQuoteTime} style={styles.quoteInput} />
          <Pressable accessibilityRole="button" onPress={() => setAdjustmentKind((kind) => kind === "custom" ? "discount" : "custom")}>
            <Text style={styles.label}>{adjustmentKind === "discount" ? "Discount adjustment · tap to switch" : "Additional charge or quoted item · tap to add discount"}</Text>
          </Pressable>
          <TextInput accessibilityLabel="Charge description" value={extraLabel} onChangeText={setExtraLabel} placeholder="Description (service, transport, Meet & Greet…)" style={styles.quoteInput} />
          <TextInput accessibilityLabel="Charge amount" value={extraAmount} onChangeText={setExtraAmount} keyboardType="decimal-pad" placeholder="0.00" style={styles.quoteInput} />
          <TextInput accessibilityLabel="Quotation explanation" value={quoteNote} onChangeText={setQuoteNote} placeholder="Explain schedule or price changes" multiline style={[styles.quoteInput, styles.quoteMultiline]} />
          {quoteError ? <Text accessibilityRole="alert" style={styles.errorText}>{quoteError}</Text> : null}
          <PrimaryButton label={quoteBusy ? "Sending quotation…" : "Send quotation"} busy={quoteBusy} disabled={quoteBusy}
            onPress={() => {
              const dates = quoteDates.split(",").map((date) => date.trim()).filter(Boolean);
              const amount = Math.round(Number(extraAmount || "0") * 100);
              const originalDateCount = Math.max(1, booking.pricingSnapshot?.dates.length ?? booking.dates.length);
              const lineItems: BookingQuote["lineItems"] = (booking.pricingSnapshot?.lines ?? []).map((line) => ({
                kind: line.kind === "size" ? "size" : line.kind === "add_on" ? "add_on" : "service",
                label: line.label,
                amountCentavos: (() => {
                  const dateBased = line.basis.some((unit) => unit === "visit" || unit === "day" || unit === "night") ||
                    (line.kind !== "add_on" && line.basis.includes("hour"));
                  return dateBased ? Math.round(line.amountCentavos * dates.length / originalDateCount) : line.amountCentavos;
                })(),
                quantity: (() => {
                  const dateBased = line.basis.some((unit) => unit === "visit" || unit === "day" || unit === "night") ||
                    (line.kind !== "add_on" && line.basis.includes("hour"));
                  return dateBased ? line.quantityNumerator / line.quantityDenominator * dates.length / originalDateCount :
                    line.quantityNumerator / line.quantityDenominator;
                })(),
                unit: line.basis.join(" + "),
              }));
              if (!lineItems.length && !booking.pricingSnapshot && booking.servicePrice !== undefined && booking.serviceUnit !== "pet") lineItems.push({ kind: "service",
                label: `${booking.serviceName} · provider rate`, amountCentavos: Math.round(booking.servicePrice * 100) * dates.length,
                quantity: dates.length, unit: booking.serviceUnit ?? "service" });
              if (extraLabel.trim()) lineItems.push({ kind: adjustmentKind, label: extraLabel.trim(), amountCentavos: amount,
                explanation: quoteNote.trim() || undefined });
              const timePreferences = booking.timePreferences ? Object.fromEntries(dates.map((date) => [date, quoteTime])) : undefined;
              setQuoteError(null);
              setQuoteBusy(true);
              void createBookingQuote(booking.id, { schedule: { dates, timePreference: quoteTime,
                ...(timePreferences ? { timePreferences } : {}), ...(booking.overnightStay ? { checkOutTime: booking.checkOutTime } : {}),
                durationMinutes: booking.serviceDurationMinutes ?? 60 }, lineItems, explanation: quoteNote.trim() })
                .then((quote) => { setQuotes((current) => [...current, quote]); setEditingQuote(false); })
                .catch((error: unknown) => setQuoteError(error instanceof Error ? error.message : "Quotation could not be sent."))
                .finally(() => setQuoteBusy(false));
            }} />
          <Pressable accessibilityRole="button" onPress={() => setEditingQuote(false)}><Text style={styles.retryText}>Cancel</Text></Pressable>
        </> : <Pressable accessibilityRole="button" onPress={() => setEditingQuote(true)} style={styles.quoteButton}>
          <Text style={styles.quoteButtonText}>{latestQuote ? "Revise schedule or quotation" : "Prepare schedule and quotation"}</Text>
        </Pressable>}
      </View> : null}
      {booking.careNotes ? (
        <Text style={styles.detail}>Care notes: {booking.careNotes}</Text>
      ) : null}
      {booking.schedulingFlexibility ? <Text style={styles.detail}>
        Scheduling preference: {booking.schedulingFlexibility === "flexible" ? "Owner is flexible" : "Requested times preferred"}
      </Text> : null}
      {booking.schedulingInstructions ? <Text style={styles.detail}>Scheduling instructions: {booking.schedulingInstructions}</Text> : null}
      {booking.introPreferred ? (
        <Text style={styles.detail}>Owner prefers a meet-and-greet first.</Text>
      ) : null}
      {booking.status === "pending" &&
        (confirming ? (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmText}>
              {confirming === "accepted"
                ? "Accept this request?"
                : "Decline this request?"}
            </Text>
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => setConfirming(null)}
                style={styles.action}
              >
                <Text style={styles.actionText}>Keep pending</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  onRespond(confirming);
                  setConfirming(null);
                }}
                style={styles.action}
              >
                <Text style={styles.actionText}>
                  {busy ? "Saving…" : "Confirm"}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={isBackendConfigured && (!latestQuote || !ownerApproved)}
              onPress={() => setConfirming("accepted")}
              style={[styles.acceptButton, isBackendConfigured && (!latestQuote || !ownerApproved) && { opacity: 0.45 }]}
            >
              <Text style={styles.acceptText}>Accept</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirming("declined")}
              style={styles.declineButton}
            >
              <Text style={styles.declineText}>Decline</Text>
            </Pressable>
          </View>
        ))}
    </View>
  );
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
  const [actionError, setActionError] = useState<string | null>(null);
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
          setActionError("Organization requests require an approved provider response process.");
          return;
        }
        const [availabilityLoaded, bookingsLoaded] = await Promise.all([
          retryAvailability(),
          retryLoad(),
        ]);
        if (!availabilityLoaded || !bookingsLoaded) {
          setActionError(
            "Current availability or bookings could not be refreshed. Try again.",
          );
          return;
        }
        const currentBookings = getCurrentBookings();
        const booking = currentBookings.find((item) => item.id === id);
        if (!booking || !availabilityReady) {
          setActionError(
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
          setActionError(
            "This request no longer matches your services or pet capacity. Review your listing before accepting.",
          );
          return;
        }
        if (
          booking.serviceName === "Overnight care" &&
          booking.dates.length > sitter.longStayNights
        ) {
          setActionError(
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
          setActionError(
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
          setActionError(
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
          setActionError("The overnight stay no longer fits your check-in or check-out availability.");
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
          setActionError(
            "The overnight end time no longer fits your saved availability. Ask the owner to choose another time.",
          );
          return;
        }
      }
      await respondToBooking(id, status);
      showFeedback(status === "accepted" ? "Request accepted." : "Request declined.");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The response could not be saved. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <FlatList
        data={isReady ? visibleBookings : []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.eyebrow}>PET SITTER SPACE</Text>
            <Text style={styles.title}>Bookings</Text>
            <Text style={styles.subtitle}>
              Review customer, pet, schedule, and recorded pricing details.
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
              onPress={() => { void retryLoad(); }} style={styles.retryRow}>
              <Text style={styles.retryText}>Refresh requests</Text>
            </Pressable> : null}
            {syncError ? <Text accessibilityRole="alert" style={styles.errorText}>{syncError}</Text> : null}
            <View style={styles.profileSelect}>
              <Text style={styles.profileSelectText}>
                {sitter?.name ?? "Your sitter profile"}
              </Text>
              <Ionicons name="paw-outline" size={19} color={colors.primary} />
            </View>
            <Text style={styles.subtitle}>
              {rating
                ? `★ ${rating.average.toFixed(1)} ${sitter?.providerClassification === "organization" ? "provider rating" : "reliability"} · ${rating.count} ${rating.count === 1 ? "rating" : "ratings"}`
                : "No provider ratings yet"}
            </Text>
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
            {actionError && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {actionError}
              </Text>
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
                ? "Bookings for this provider account appear here. Petsy checks for updates while the app is open."
                : "Booking requests recorded on this device appear here."} />
          )
        }
        renderItem={({ item }) => (
          <IncomingCard
            booking={item}
            busy={busyId === item.id}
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
  profileSelect: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.primarySoft,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  profileSelectText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  profileOptions: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    overflow: "hidden",
  },
  profileOption: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  profileOptionText: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29 },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  separator: { height: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  ownerCopy: { flex: 1, gap: spacing.xs },
  ownerName: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 17,
  },
  service: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  dates: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  quoteBox: { gap: spacing.sm, padding: spacing.md, backgroundColor: colors.primarySoft, borderRadius: radius.input },
  quoteTitle: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 12 },
  quoteInput: { minHeight: 42, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input,
    color: colors.text, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  quoteMultiline: { minHeight: 76, textAlignVertical: "top" },
  quoteButton: { minHeight: 42, justifyContent: "center", alignItems: "center", borderRadius: radius.input,
    backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  quoteButtonText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  detail: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  infoBox: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.input,
    backgroundColor: colors.primarySoft,
  },
  infoText: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: { flexDirection: "row", gap: spacing.sm },
  acceptButton: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.input,
    backgroundColor: colors.primary,
  },
  acceptText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  declineButton: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.input,
    backgroundColor: colors.errorSoft,
  },
  declineText: {
    color: colors.error,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  confirmBox: {
    padding: spacing.md,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.input,
    gap: spacing.sm,
  },
  confirmText: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  action: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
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
  retryText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
});
