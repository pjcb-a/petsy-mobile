import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { readableDate } from "@/features/availability/dates";
import { formatBookingDates } from "@/features/bookings/bookingDates";
import { BookingPriceBreakdown } from "@/features/bookings/BookingPriceBreakdown";
import { bookingPriceSummary } from "@/features/bookings/bookingPricing";
import { BookingStatusBadge } from "@/features/bookings/BookingStatusBadge";
import { bookingQuoteLineLabel, useBookings, type Booking, type BookingQuote } from "@/features/bookings/BookingStore";
import { bookingScheduleLines } from "@/features/bookings/bookingTime";
import { petAgeRange } from "@/features/profiles/petAge";
import { formatPeso } from "@/features/sitters/model";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { InboxQuoteEditor } from "./InboxQuoteEditor";

function DetailField({ label, value }: { label: string; value?: string | null }) {
  return value ? <View style={styles.field}><Text style={styles.label}>{label}</Text><Text selectable style={styles.detail}>{value}</Text></View> : null;
}

function BookingDetails({ booking, schedule }: { booking: Booking; schedule: string[] }) {
  const priceSummary = bookingPriceSummary(booking);
  return <View style={styles.details}>
    <View style={styles.detailsSection}>
      <Text accessibilityRole="header" style={styles.heading}>Schedule and care</Text>
      <DetailField label={booking.status === "pending" ? "Owner’s requested dates and times" : "Booking schedule"} value={schedule.join("\n")} />
      <DetailField label="Flexibility" value={booking.schedulingFlexibility === "flexible" ? "Owner is flexible"
        : booking.schedulingFlexibility === "specific" ? "Owner prefers these times" : undefined} />
      <DetailField label="Scheduling instructions" value={booking.schedulingInstructions} />
      <DetailField label="Care notes" value={booking.careNotes} />
      {booking.introPreferred ? <DetailField label="Meet-and-greet" value="Requested before care" /> : null}
    </View>
    <View style={styles.detailsSection}>
      <Text accessibilityRole="header" style={styles.heading}>Pets</Text>
      {booking.pets.length ? booking.pets.map((pet, index) => <View key={`${pet.name}-${index}`} style={styles.pet}>
        <Text style={styles.heading}>{pet.name}</Text>
        <Text style={styles.detail}>{[pet.petType, pet.breed].filter(Boolean).join(" · ")}</Text>
        <View style={styles.facts}>
          <DetailField label="Age range" value={petAgeRange(pet)} />
          <DetailField label="Date of birth" value={pet.birthday ? readableDate(pet.birthday) : undefined} />
          <DetailField label="Gender" value={pet.gender} />
          <DetailField label="Size" value={pet.sizeCategory} />
          <DetailField label="Temperament" value={pet.temperament} />
        </View>
        <DetailField label="Care instructions" value={pet.careNeeds} />
        <DetailField label="Other pet details" value={pet.details} />
      </View>) : <Text style={styles.detail}>{booking.petDetails || "Pet details are unavailable."}</Text>}
    </View>
    <View style={styles.detailsSection}>
      <Text accessibilityRole="header" style={styles.heading}>Owner and care location</Text>
      <DetailField label="Owner" value={booking.ownerName} />
      <DetailField label={booking.ownerContact.includes("@") ? "Email" : "Contact"} value={booking.ownerContact} />
      <DetailField label="Care address" value={booking.ownerAddress} />
    </View>
    {priceSummary && !booking.pricingSnapshot && !booking.acceptedQuotation ?
      <DetailField label="Estimated service total" value={formatPeso(priceSummary.total)} /> : null}
    <BookingPriceBreakdown booking={booking} />
  </View>;
}

const quoteSteps: Record<string, { title: string; guidance: string }> = {
  new: { title: "Prepare a quotation", guidance: "Review the care details, then send the owner a proposed schedule and price." },
  waiting: { title: "Waiting for owner approval", guidance: "The owner can approve this quote or suggest changes." },
  revision_requested: { title: "Owner requested changes", guidance: "Review the owner’s suggestion and send an updated quote." },
  declined: { title: "Owner declined the quote", guidance: "You can send a revised quote or decline the booking request." },
  approved: { title: "Ready to confirm", guidance: "The owner approved the schedule and price. Confirm to book the care." },
};

export function InboxBookingCard({ booking, busy, responseError, onRespond }: {
  booking: Booking;
  busy: boolean;
  responseError?: string;
  onRespond: (status: "accepted" | "declined") => void;
}) {
  const { getBookingQuotes } = useBookings();
  const [showDetails, setShowDetails] = useState(false);
  const [showQuoteDetails, setShowQuoteDetails] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState<"accepted" | "declined" | null>(null);
  const [retry, setRetry] = useState(0);
  const pending = booking.status === "pending";
  const quoteKey = `${booking.id}:${booking.revision ?? ""}:${retry}`;
  const [result, setResult] = useState<{ key: string; quote?: BookingQuote; error?: string }>();
  useEffect(() => {
    if (!isBackendConfigured || !pending) return;
    let active = true;
    void getBookingQuotes(booking.id).then((quotes) => {
      if (active) setResult({ key: quoteKey, quote: quotes.at(-1) });
    }).catch(() => { if (active) setResult({ key: quoteKey, error: "The quotation status could not load." }); });
    return () => { active = false; };
  }, [booking.id, getBookingQuotes, pending, quoteKey]);

  const current = result?.key === quoteKey ? result : undefined;
  const quote = current?.quote;
  const decision = quote?.responses?.at(-1);
  const step = quoteSteps[decision?.action ?? ""] ?? quoteSteps[quote ? "waiting" : "new"];
  const canConfirm = !isBackendConfigured || decision?.action === "approved";
  const requested = pending ? booking.requestedSchedule ?? booking : booking;
  const schedule = bookingScheduleLines({ ...booking, ...requested });
  const suggested = decision?.proposedSchedule;

  return <View style={styles.card}>
    <View style={styles.cardTop}>
      <View style={styles.ownerCopy}>
        <Text style={styles.ownerName}>{booking.ownerName}</Text>
        <Text style={styles.detail}>{booking.serviceName} · {booking.petCount} {booking.petCount === 1 ? "pet" : "pets"}</Text>
      </View>
      {!pending || !isBackendConfigured ? <BookingStatusBadge status={booking.status} /> : null}
    </View>
    <View style={styles.scheduleSummary}>
      <Ionicons name="calendar-outline" color={colors.primary} size={20} />
      <View style={styles.ownerCopy}>
        <Text style={styles.label}>{pending ? "Requested schedule" : "Care schedule"}</Text>
        {schedule.length > 2 ? <Text style={styles.detail}>{formatBookingDates(requested.dates, booking.overnightStay)}</Text>
          : schedule.map((line, index) => <Text style={styles.detail} key={index}>{line}</Text>)}
      </View>
    </View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: showDetails }} onPress={() => setShowDetails(!showDetails)}
      style={styles.detailsToggle}>
      <Text style={styles.link}>{showDetails ? "Hide care details" : "View care details"}</Text>
      <Ionicons name={showDetails ? "chevron-up" : "chevron-down"} color={colors.primary} size={18} />
    </Pressable>
    {showDetails ? <BookingDetails booking={booking} schedule={schedule} /> : null}
    {pending ? <View style={[styles.nextStep, canConfirm && isBackendConfigured && styles.ready]}>
      {responseError ? <Text accessibilityRole="alert" style={styles.error}>{responseError}</Text> : null}
      {isBackendConfigured && !current ? <Text accessibilityLiveRegion="polite" style={styles.detail}>Checking quotation status…</Text>
        : current?.error ? <>
          <Text accessibilityRole="alert" style={styles.error}>{current.error}</Text>
          <PrimaryButton variant="outline" label="Retry quotation" onPress={() => setRetry((value) => value + 1)} />
        </> : <>
          <Text accessibilityRole="header" style={styles.heading}>{isBackendConfigured ? step.title : "Respond to request"}</Text>
          {isBackendConfigured ? <Text style={styles.detail}>{step.guidance}</Text> : null}
          {quote && !editing ? <View style={styles.quoteSummary}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: showQuoteDetails }} style={styles.detailsToggle}
              onPress={() => setShowQuoteDetails(!showQuoteDetails)}>
              <Text style={styles.label}>Quote {quote.version} · {formatPeso(quote.totalCentavos / 100)}</Text>
              <Ionicons name={showQuoteDetails ? "chevron-up" : "chevron-down"} color={colors.primary} size={18} />
            </Pressable>
            {showQuoteDetails ? <>
              {bookingScheduleLines({ ...quote.schedule, overnightStay: booking.overnightStay,
                serviceDurationMinutes: quote.schedule.durationMinutes }).map((line, index) => <Text key={index} style={styles.detail}>{line}</Text>)}
              {quote.lineItems.map((line, index) => <Text key={index} style={styles.detail}>
                {bookingQuoteLineLabel(line)} · {line.kind === "discount" ? "−" : ""}{formatPeso(line.amountCentavos / 100)}
              </Text>)}
              {quote.explanation ? <Text style={styles.detail}>{quote.explanation}</Text> : null}
            </> : <Text style={styles.detail}>{formatBookingDates(quote.schedule.dates, booking.overnightStay)}</Text>}
          </View> : null}
          {suggested || decision?.note ? <View style={styles.quoteSummary}>
            {suggested ? <DetailField label="Owner’s suggested schedule" value={bookingScheduleLines({ ...suggested,
              overnightStay: booking.overnightStay, serviceDurationMinutes: suggested.durationMinutes }).join("\n")} /> : null}
            <DetailField label="Note from the owner" value={decision?.note} />
          </View> : null}
          {editing ? <InboxQuoteEditor key={quote?.id ?? booking.id} booking={booking} latestQuote={quote}
            onCancel={() => setEditing(false)} onSent={(sent) => { setResult({ key: quoteKey, quote: sent }); setEditing(false); }} />
            : confirming ? <View style={styles.confirm}>
              <Text style={styles.label}>{confirming === "accepted" ? "Confirm this schedule?" : "Decline this booking request?"}</Text>
              <PrimaryButton busy={busy} label={confirming === "accepted" ? "Confirm booking" : "Decline request"}
                disabled={confirming === "accepted" && !canConfirm} onPress={() => { onRespond(confirming); setConfirming(null); }} />
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => setConfirming(null)} style={styles.textButton}>
                <Text style={styles.link}>Keep pending</Text>
              </Pressable>
            </View> : <>
              {canConfirm ? <PrimaryButton disabled={busy} label={busy ? "Saving response…" : "Confirm booking"}
                onPress={() => setConfirming("accepted")} /> : null}
              {isBackendConfigured ? <PrimaryButton variant={quote && decision?.action !== "revision_requested" ? "outline" : "primary"}
                disabled={busy} label={quote ? "Revise quotation" : "Prepare quotation"} onPress={() => setEditing(true)} /> : null}
            </>}
        </>}
      {(!isBackendConfigured || current && !current.error) && !editing && !confirming ? <Pressable accessibilityRole="button" disabled={busy} style={styles.textButton}
        onPress={() => setConfirming("declined")}><Text style={styles.decline}>Decline request</Text></Pressable> : null}
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  ownerCopy: { flex: 1, gap: spacing.xs },
  ownerName: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 20 },
  scheduleSummary: { flexDirection: "row", gap: spacing.sm, padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.surfaceMuted },
  detail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  heading: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  field: { gap: spacing.xs },
  detailsToggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44, paddingHorizontal: spacing.xs },
  details: { gap: spacing.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input },
  detailsSection: { gap: spacing.md },
  pet: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.surfaceMuted },
  facts: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.xl, rowGap: spacing.sm },
  nextStep: { gap: spacing.md, padding: spacing.md, borderRadius: radius.input, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
  ready: { backgroundColor: colors.successSoft },
  quoteSummary: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.surface },
  confirm: { gap: spacing.sm },
  textButton: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.xs },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  decline: { color: colors.error, fontFamily: fontFamily.bold, fontSize: 14 },
  error: { color: colors.error, fontFamily: fontFamily.bold, fontSize: 14 },
});
