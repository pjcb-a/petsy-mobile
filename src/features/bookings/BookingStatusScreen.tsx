import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";
import { bookingScheduleLines, formatBookingTime } from "@/features/bookings/bookingTime";
import { bookingPriceSummary } from "@/features/bookings/bookingPricing";
import { BookingPriceBreakdown } from "@/features/bookings/BookingPriceBreakdown";
import { BookingPaymentDetails } from "@/features/bookings/BookingPaymentDetails";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { formatPeso } from "@/features/sitters/model";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatBookingDates } from "./bookingDates";
import { formatBookingPets } from "./bookingPets";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { BookingSchedulePicker, bookingScheduleError } from "./BookingSchedulePicker";
import { bookingQuoteLineLabel, isBookingOwner, useBookings, type BookingQuote, type BookingSchedule } from "./BookingStore";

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
  const [quoteRetry, setQuoteRetry] = useState(0);
  const [quoteLoadError, setQuoteLoadError] = useState(false);
  const [quoteActionBusy, setQuoteActionBusy] = useState(false);
  const [showPaymentPopupAfterApproval, setShowPaymentPopupAfterApproval] = useState(false);
  const quoteActionRef = useRef(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<{ quoteId: string; schedule: BookingSchedule; note: string } | null>(null);
  const booking = bookings.find((item) => item.id === bookingId);
  const bookingRevision = booking?.revision;
  useEffect(() => {
    if (!bookingId || !isBackendConfigured) return;
    let active = true;
    void getBookingQuotes(bookingId).then((result) => {
      if (active) { setQuotes(result); setQuoteLoadError(false); }
    }).catch(() => { if (active) { setQuotes([]); setQuoteLoadError(true); } });
    return () => { active = false; };
  }, [bookingId, bookingRevision, getBookingQuotes, quoteRetry]);
  const latestQuote = quotes.at(-1);
  const decision = latestQuote?.responses?.at(-1);
  const editingSuggestion = suggestion && suggestion.quoteId === latestQuote?.id ? suggestion : null;
  const priceSummary = booking ? bookingPriceSummary(booking) : null;
  const isOwner = booking ? isBookingOwner(booking, owner?.email, accountId) : false;

  async function respondToQuote(action: "approved" | "revision_requested" | "declined") {
    if (!booking || !latestQuote || quoteActionRef.current) return;
    const draft = action === "revision_requested" ? editingSuggestion : null;
    if (action === "revision_requested" && !draft) return;
    const error = draft && bookingScheduleError(draft.schedule, !!booking.overnightStay);
    if (error) { setQuoteError(error); return; }
    quoteActionRef.current = true;
    setQuoteActionBusy(true);
    setQuoteError(null);
    try {
      await respondToBookingQuote(booking.id, latestQuote.id, action, draft?.note, draft?.schedule);
      setShowPaymentPopupAfterApproval(action === "approved");
      setSuggestion(null);
      const updated = await getBookingQuotes(booking.id);
      setQuotes(updated);
    } catch (reason) {
      setQuoteError(reason instanceof Error ? reason.message : "Quotation response could not be saved.");
    } finally {
      quoteActionRef.current = false;
      setQuoteActionBusy(false);
    }
  }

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
          ? latestQuote ? "The booking stays pending until you approve the quote and the sitter confirms it."
            : isBackendConfigured ? "Waiting for the sitter to respond." : "Waiting for a response in the sitter workspace on this device."
          : booking.status === "accepted"
            ? "Your booking is confirmed. The receipt records the agreed schedule and price."
            : booking.status === "completed"
              ? "You confirmed that this care service is complete."
              : booking.status === "declined"
                ? "The sitter declined this request. You can look for another match."
                : booking.status === "cancelled"
                  ? "You cancelled this request. Its dates are no longer booked."
                  : "This older care plan has not been requested."}
      </Text>
      {isOwner && (booking.scheduleConfirmed || booking.status === "accepted" || booking.status === "completed") ?
        <View style={styles.completionAction}><PrimaryButton label="View booking receipt" variant="outline"
          onPress={() => router.push({ pathname: "/bookings/receipt/[id]", params: { id: booking.id } })} /></View> : null}
      {isOwner && booking.status === "pending" && quoteLoadError ? <View style={styles.card}>
        <Text accessibilityRole="alert" style={styles.error}>The quotation could not be loaded.</Text>
        <PrimaryButton label="Retry quotation" variant="outline" onPress={() => setQuoteRetry((value) => value + 1)} />
      </View> : null}
      {isOwner && latestQuote && booking.status === "pending" ? <View style={styles.card}>
        <Text style={styles.detailLabel}>Provider quotation · version {latestQuote.version}</Text>
        <Text style={styles.detailLabel}>Proposed schedule</Text>
        {bookingScheduleLines({ ...latestQuote.schedule, overnightStay: booking.overnightStay,
          serviceDurationMinutes: latestQuote.schedule.durationMinutes }).map((line, index) =>
          <Text key={index} style={styles.detail}>{line}</Text>)}
        {latestQuote.lineItems.map((line, index) => <Row key={`${latestQuote.id}-${index}`}
          label={`${bookingQuoteLineLabel(line)}${line.explanation ? ` · ${line.explanation}` : ""}`}
          value={`${line.kind === "discount" ? "−" : ""}${formatPeso(line.amountCentavos / 100)}`} />)}
        {latestQuote.explanation ? <Text style={styles.detail}>{latestQuote.explanation}</Text> : null}
        <Row label="Final quotation" value={formatPeso(latestQuote.totalCentavos / 100)} />
        {decision?.action === "approved" ? <Text style={styles.statusExplanation}>You approved the quote. The sitter can now confirm the booking.</Text>
          : decision?.action === "revision_requested" ? <Text style={styles.statusExplanation}>Your suggestion was sent. Review the revised quote when the sitter responds.</Text>
            : decision?.action === "declined" ? <Text style={styles.statusExplanation}>You declined this quote.</Text> : null}
        {editingSuggestion ? <View style={styles.completionAction}>
          <Text accessibilityRole="header" style={styles.detailLabel}>Suggest a schedule</Text>
          <Text style={styles.detail}>{decision?.action === "approved"
            ? "Sending changes withdraws your approval so the sitter can prepare a revised quote."
            : "Choose the dates and times that work for you. The sitter will review your suggestion."}</Text>
          <BookingSchedulePicker schedule={editingSuggestion.schedule} overnight={!!booking.overnightStay} disabled={quoteActionBusy}
            onChange={(schedule) => setSuggestion({ ...editingSuggestion, schedule })} />
          <Text style={styles.detailLabel}>Note for the sitter (optional)</Text>
          <TextInput accessibilityLabel="Note for the sitter" value={editingSuggestion.note} maxLength={1000} multiline editable={!quoteActionBusy}
            onChangeText={(note) => setSuggestion({ ...editingSuggestion, note })} style={styles.suggestionNote} />
          {quoteError ? <Text accessibilityRole="alert" style={styles.error}>{quoteError}</Text> : null}
          <PrimaryButton label={quoteActionBusy ? "Sending changes…" : "Send suggested changes"} busy={quoteActionBusy}
            onPress={() => { void respondToQuote("revision_requested"); }} />
          <PrimaryButton variant="outline" label="Cancel editing" disabled={quoteActionBusy}
            onPress={() => { setSuggestion(null); setQuoteError(null); }} />
        </View> : <View style={styles.completionAction}>
          {quoteError ? <Text accessibilityRole="alert" style={styles.error}>{quoteError}</Text> : null}
          {decision?.action !== "approved" && decision?.action !== "revision_requested" ?
            <PrimaryButton label="Approve quote and schedule" disabled={quoteActionBusy}
              onPress={() => { void respondToQuote("approved"); }} /> : null}
          <PrimaryButton variant="outline" label={decision?.action === "revision_requested" ? "Edit suggested changes" : "Suggest changes"}
            disabled={quoteActionBusy} onPress={() => {
              setQuoteError(null);
              setSuggestion({ quoteId: latestQuote.id, schedule: decision?.proposedSchedule ?? latestQuote.schedule,
                note: decision?.action === "revision_requested" ? decision.note : "" });
            }} />
          {decision?.action !== "approved" && decision?.action !== "declined" ? <Pressable accessibilityRole="button" disabled={quoteActionBusy}
            style={styles.declineQuote} onPress={() => { void respondToQuote("declined"); }}>
            <Text style={styles.error}>Decline quotation</Text>
          </Pressable> : null}
        </View>}
      </View> : null}
      <BookingPaymentDetails bookingId={booking.id} status={booking.status} isOwner={isOwner} revision={booking.revision}
        quoteId={latestQuote?.id} showPopupAfterApproval={showPaymentPopupAfterApproval}
        onPopupDismiss={() => setShowPaymentPopupAfterApproval(false)} />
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
  suggestionNote: { minHeight: 80, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input,
    padding: spacing.md, color: colors.text, backgroundColor: colors.surface, fontFamily: fontFamily.regular, fontSize: 16, textAlignVertical: "top" },
  declineQuote: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm },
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
