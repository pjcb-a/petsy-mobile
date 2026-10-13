import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { todayIso } from "@/features/availability/dates";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { BookingActions } from "./BookingActions";
import { formatBookingDates } from "./bookingDates";
import { formatBookingPets } from "./bookingPets";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { useBookings } from "./BookingStore";

export function BookingStatusScreen({
  bookingId,
}: {
  bookingId: string | undefined;
}) {
  const { bookings, isReady, error, retryLoad } = useBookings();
  const booking = bookings.find((item) => item.id === bookingId);

  if (!isReady)
    return (
      <Screen>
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
          <ActivityIndicator color={colors.primary} />
        )}
      </Screen>
    );
  if (!booking)
    return (
      <Screen>
        <Text style={styles.title}>Booking unavailable</Text>
        <PrimaryButton
          label="Back to bookings"
          onPress={() => router.replace("/bookings")}
        />
      </Screen>
    );

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace("/bookings")}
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
          ? "Waiting for the sitter to respond in this app."
          : booking.status === "accepted"
            ? "The sitter accepted this request in this app. Confirm details directly before care begins."
            : booking.status === "declined"
              ? "The sitter declined this request. You can look for another match."
              : booking.status === "cancelled"
                ? "You cancelled this request. Its dates are no longer booked."
                : "This older care plan has not been requested."}
      </Text>
      <View style={styles.card}>
        <Row label="Service" value={booking.serviceName} />
        <Row label="Dates" value={formatBookingDates(booking.dates)} />
        {booking.timePreference ? (
          <Row label="Preferred time" value={booking.timePreference} />
        ) : null}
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
      <BookingActions booking={booking} />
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
      ) : booking.status === "accepted" &&
        booking.dates[booking.dates.length - 1] < todayIso() ? (
        <RatingForm bookingId={booking.id} />
      ) : null}
      <View style={styles.placeholder}>
        <Ionicons
          name="shield-checkmark-outline"
          size={22}
          color={colors.primary}
        />
        <View style={styles.placeholderCopy}>
          <Text style={styles.placeholderTitle}>Sitter verification</Text>
          <Text style={styles.placeholderText}>
            Identity checks are not available in the app yet. Review the profile
            and arrange an introduction before care.
          </Text>
        </View>
      </View>
      <View style={styles.placeholder}>
        <Ionicons
          name="chatbubble-ellipses-outline"
          size={22}
          color={colors.primary}
        />
        <View style={styles.placeholderCopy}>
          <Text style={styles.placeholderTitle}>In-app chat</Text>
          <Text style={styles.placeholderText}>
            Messaging will be added later. No chat is sent from this screen.
          </Text>
        </View>
      </View>
      <Text style={styles.localNote}>
        Booking changes on this device are not delivered to another device yet.
      </Text>
      <PrimaryButton
        label="View sitter profile"
        onPress={() =>
          router.navigate({
            pathname: "/sitters/[id]",
            params: { id: booking.sitterId },
          })
        }
      />
    </Screen>
  );
}

function RatingForm({ bookingId }: { bookingId: string }) {
  const { rateBooking } = useBookings();
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit() {
    if (score < 1) {
      setError("Choose a score from 1 to 5.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await rateBooking(bookingId, score, comment);
    } catch {
      setError("Your rating could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <View style={styles.ratingCard}>
      <Text style={styles.ratingTitle}>How reliable was your sitter?</Text>
      <Text style={styles.detail}>
        Rate this completed care request. You can rate it once.
      </Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable
            key={value}
            accessibilityLabel={`${value} ${value === 1 ? "star" : "stars"}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: score === value }}
            onPress={() => setScore(value)}
            style={styles.starButton}
          >
            <Ionicons
              name={value <= score ? "star" : "star-outline"}
              size={29}
              color={colors.warning}
            />
          </Pressable>
        ))}
      </View>
      <TextInput
        accessibilityLabel="Rating comment"
        value={comment}
        onChangeText={setComment}
        multiline
        maxLength={500}
        placeholder="What went well? (optional)"
        placeholderTextColor={colors.textMuted}
        style={styles.ratingInput}
      />
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <PrimaryButton
        label={saving ? "Saving…" : "Save rating"}
        disabled={saving}
        onPress={() => {
          void submit();
        }}
      />
    </View>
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
  placeholder: {
    flexDirection: "row",
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.input,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  placeholderCopy: { flex: 1, gap: spacing.xs },
  placeholderTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  placeholderText: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  localNote: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    marginVertical: spacing.xl,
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
  stars: { flexDirection: "row", gap: spacing.sm },
  starButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  ratingInput: {
    minHeight: 76,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    padding: spacing.md,
    textAlignVertical: "top",
  },
});
