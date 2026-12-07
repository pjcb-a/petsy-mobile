import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";
import { bookingScheduleLines, formatBookingTime } from "@/features/bookings/bookingTime";
import { bookingPriceSummary } from "@/features/bookings/bookingPricing";
import { BookingPriceBreakdown } from "@/features/bookings/BookingPriceBreakdown";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { formatPeso } from "@/features/sitters/model";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatBookingDates } from "./bookingDates";
import { formatBookingPets } from "./bookingPets";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { isBookingOwner, useBookings, type BookingQuote } from "./BookingStore";

export function BookingStatusScreen({
  bookingId,
}: {
  bookingId: string | undefined;
}) {
  const { showFeedback } = useFeedback();
  const { bookings, isReady, error, syncError, retryLoad, completeBooking } =
    useBookings();
  const { getBookingQuotes, respondToBookingQuote } = useBookings();
  const { owner } = useProfiles();
  const { accountId } = useRole();
  const [completing, setCompleting] = useState(false);
  const completingRef = useRef(false);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<BookingQuote[]>([]);
  const [quoteActionBusy, setQuoteActionBusy] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const booking = bookings.find((item) => item.id === bookingId);
  useEffect(() => {
    if (!bookingId || !isBackendConfigured) return;
    void getBookingQuotes(bookingId).then(setQuotes).catch(() => setQuotes([]));
  }, [bookingId, getBookingQuotes]);
  const latestQuote = quotes.at(-1);
  const priceSummary = booking ? bookingPriceSummary(booking) : null;
  const isOwner = booking ? isBookingOwner(booking, owner?.email, accountId) : false;

  async function confirmCompletion() {
    if (!booking || completingRef.current) return;
    completingRef.current = true;
    setCompleting(true);
    setCompletionError(null);
    try {
      await completeBooking(booking.id);
      showFeedback("Booking marked complete.");
    } catch {
      setCompletionError("Completion could not be saved. Please try again.");
      completingRef.current = false;
      setCompleting(false);
      return;
    }
    router.replace({
      pathname: "/bookings/rate/[id]",
      params: { id: booking.id },
    });
  }

  if (!isReady)
    return (
      <Screen bottomNavigation>
        {error ? (
          <>
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
            <PrimaryButton
              label="Try again"
              onPress={() => {
                void retryLoad();
              }}
            />
          </>
        ) : (
          <LoadingState label="Loading booking status…" />
        )}
      </Screen>
    );
  if (!booking)
    return (
      <Screen bottomNavigation>
        <Text style={styles.title}>Booking unavailable</Text>
        <PrimaryButton
          label="Back to bookings"
          onPress={() => router.dismissTo("/bookings")}
        />
      </Screen>
    );

  return (
    <Screen bottomNavigation>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.dismissTo("/bookings")}
        style={styles.back}
      >
        <Ionicons name="arrow-back" size={19} color={colors.primary} />
        <Text style={styles.backText}>Bookings</Text>
      </Pressable>
      <Text style={styles.eyebrow}>BOOKING STATUS</Text>
      <Text style={styles.title}>{booking.sitterName}</Text>
      <BookingStatusBadge status={booking.status} />
      <Text style={styles.statusExplanation}>
        {booking.status === "pending"
          ? isBackendConfigured ? "Waiting for the sitter to respond." : "Waiting for a response in the sitter workspace on this device."
          : booking.status === "accepted"
            ? "The request was accepted in the sitter workspace. Confirm details directly before care begins."
            : booking.status === "completed"
              ? "You confirmed that this care service is complete."
              : booking.status === "declined"
                ? "The sitter declined this request. You can look for another match."
                : booking.status === "cancelled"
                  ? "You cancelled this request. Its dates are no longer booked."
                  : "This older care plan has not been requested."}
      </Text>
      <View style={styles.card}>
        <Row label="Service" value={booking.serviceName} />
        {booking.servicePrice !== undefined && booking.serviceUnit ? <Row
          label="Listed rate when requested" value={`${formatPeso(booking.servicePrice)} /${booking.serviceUnit}`}
        /> : null}
        {priceSummary && !booking.pricingSnapshot ? <Row label={`Estimated total · ${priceSummary.appointments} ${booking.overnightStay ? priceSummary.appointments === 1 ? "night" : "nights" : priceSummary.appointments === 1 ? "appointment" : "appointments"}`}
          value={formatPeso(priceSummary.total)} /> : null}
        <BookingPriceBreakdown booking={booking} />
        <Row label={booking.overnightStay ? "Nights" : "Dates"}
          value={formatBookingDates(booking.dates, booking.overnightStay)} />
        {booking.timePreference ? booking.overnightStay || booking.timePreferences || (booking.scheduleEntries?.length ?? 0) > 1
          ? bookingScheduleLines(booking).map((line, index) =>
              <Row key={`${booking.id}-${index}`} label={index === 0 ? booking.overnightStay ? "Stay times" : "Preferred times" : ""} value={line} />)
          : <Row label="Preferred time" value={formatBookingTime(booking)} /> : null}
        {booking.providerClassification === "organization" && !booking.scheduleConfirmed ? <Text style={styles.statusExplanation}>
          Requested dates and times are preferences. The organization will confirm a schedule before accepting care.
        </Text> : null}
        <Row
          label="Pets"
          value={`${booking.petCount} ${booking.petCount === 1 ? "pet" : "pets"}`}
        />
        <Row label="Owner" value={booking.ownerName || "Not provided"} />
        {booking.ownerAddress ? (
          <Row label="Care address" value={booking.ownerAddress} />
        ) : null}
        <Text style={styles.detailLabel}>Pet details</Text>
        <Text style={styles.detail}>
          {formatBookingPets(booking.pets, booking.petDetails)}
        </Text>
        {booking.careNotes ? (
          <>
            <Text style={styles.detailLabel}>Care notes</Text>
            <Text style={styles.detail}>{booking.careNotes}</Text>
          </>
        ) : null}
      </View>
      {isOwner && latestQuote && booking.status === "pending" ? <View style={styles.card}>
        <Text style={styles.detailLabel}>Provider quotation · version {latestQuote.version}</Text>
        {latestQuote.schedule.dates.map((date) => <Row key={date} label={date}
          value={latestQuote.schedule.timePreferences?.[date] ?? latestQuote.schedule.timePreference} />)}
        {latestQuote.lineItems.map((line, index) => <Row key={`${latestQuote.id}-${index}`}
          label={`${line.label}${line.explanation ? ` · ${line.explanation}` : ""}`}
          value={formatPeso(line.amountCentavos / 100)} />)}
        {latestQuote.explanation ? <Text style={styles.detail}>{latestQuote.explanation}</Text> : null}
        <Row label="Final quotation" value={formatPeso(latestQuote.totalCentavos / 100)} />
        {latestQuote.responses?.at(-1)?.action === "approved"
          ? <Text style={styles.statusExplanation}>You approved this quotation and schedule. The provider will confirm the booking.</Text>
          : <View style={styles.completionAction}>
            {quoteError ? <Text accessibilityRole="alert" style={styles.error}>{quoteError}</Text> : null}
            {(["approved", "revision_requested", "declined"] as const).map((action) => <PrimaryButton key={action}
              label={action === "approved" ? "Approve quote and schedule" : action === "declined" ? "Decline quotation" : "Request revision"}
              busy={quoteActionBusy} disabled={quoteActionBusy}
              onPress={() => {
                setQuoteActionBusy(true); setQuoteError(null);
                void respondToBookingQuote(booking.id, latestQuote.id, action)
                  .then(() => getBookingQuotes(booking.id).then(setQuotes))
                  .catch((reason) => setQuoteError(reason instanceof Error ? reason.message : "Quotation response could not be saved."))
                  .finally(() => setQuoteActionBusy(false));
              }} />)}
          </View>}
      </View> : null}
      {booking.status === "accepted" ? (
        isOwner ? (
          <View style={styles.completionAction}>
            {completionError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {completionError}
              </Text>
            ) : null}
            <PrimaryButton
              label={
                completing ? "Saving completion…" : "Confirm booking completed"
              }
              busy={completing}
              disabled={completing}
              onPress={() => {
                void confirmCompletion();
              }}
            />
          </View>
        ) : (
          <Text style={styles.ownerNotice}>
            Only the booking owner can confirm completion.
          </Text>
        )
      ) : null}
      {booking.rating ? (
        <View style={styles.ratingCard}>
          <Text style={styles.ratingTitle}>Your reliability rating</Text>
          <Text style={styles.ratingScore}>
            {"★".repeat(booking.rating.score)}
            {"☆".repeat(5 - booking.rating.score)} · {booking.rating.score}/5
          </Text>
          {booking.rating.comment ? (
            <Text style={styles.detail}>{booking.rating.comment}</Text>
          ) : null}
        </View>
      ) : booking.status === "completed" && isOwner ? (
        <View style={styles.completionAction}>
          <PrimaryButton
            label="Rate sitter"
            onPress={() =>
              router.push({
                pathname: "/bookings/rate/[id]",
                params: { id: booking.id },
              })
            }
          />
        </View>
      ) : null}
      <Text style={styles.localNote}>
        {isBackendConfigured
          ? "This booking is saved to your account. Petsy checks for updates while the app is open; you can also refresh Bookings."
          : "Booking changes on this device are not delivered to another device yet."}
      </Text>
      {syncError ? <Text accessibilityRole="alert" style={styles.error}>{syncError}</Text> : null}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    minHeight: 44,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  backText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 29,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  statusExplanation: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.md,
  },
  card: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginTop: spacing.xl,
  },
  completionAction: { marginTop: spacing.xl, gap: spacing.sm },
  ownerNotice: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    marginTop: spacing.lg,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  rowLabel: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  rowValue: {
    flex: 1,
    textAlign: "right",
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  detailLabel: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  detail: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  localNote: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xl,
  },
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    marginBottom: spacing.lg,
  },
  ratingCard: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginTop: spacing.xl,
  },
  ratingTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
  },
  ratingScore: {
    color: colors.warning,
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
  },
});
