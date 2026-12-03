import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { LoadingState } from "@/components/ui/LoadingState";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { Screen } from "@/components/ui/Screen";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatBookingDates } from "./bookingDates";
import { isBookingOwner, useBookings } from "./BookingStore";

export function BookingRatingScreen({
  bookingId,
}: {
  bookingId: string | undefined;
}) {
  const { showFeedback } = useFeedback();
  const {
    bookings,
    isReady,
    error: loadError,
    retryLoad,
    rateBooking,
  } = useBookings();
  const { owner } = useProfiles();
  const { accountId } = useRole();
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const booking = bookings.find((item) => item.id === bookingId);

  async function submit() {
    if (!booking || savingRef.current) return;
    if (score < 1) {
      setError("Choose a score from 1 to 5.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await rateBooking(booking.id, score, comment);
      showFeedback("Sitter rating saved.");
    } catch {
      setError("Your rating could not be saved. Please try again.");
      savingRef.current = false;
      setSaving(false);
      return;
    }
    router.replace({
      pathname: "/bookings/status/[id]",
      params: { id: booking.id },
    });
  }

  if (!isReady) {
    return (
      <Screen>
        {loadError ? (
          <View style={styles.section}>
            <Text accessibilityRole="alert" style={styles.error}>
              {loadError}
            </Text>
            <PrimaryButton
              label="Try again"
              onPress={() => {
                void retryLoad();
              }}
            />
          </View>
        ) : (
          <LoadingState label="Loading your booking…" />
        )}
      </Screen>
    );
  }
  if (!booking) {
    return (
      <Screen>
        <Text style={styles.title}>Booking unavailable</Text>
        <PrimaryButton
          label="Back to bookings"
          onPress={() => router.dismissTo("/bookings")}
        />
      </Screen>
    );
  }
  if (!isBookingOwner(booking, owner?.email, accountId)) {
    return (
      <Screen>
        <Text style={styles.title}>Rating unavailable</Text>
        <Text style={styles.body}>
          Only the booking owner can rate this sitter.
        </Text>
        <PrimaryButton
          label="Back to bookings"
          onPress={() => router.dismissTo("/bookings")}
        />
      </Screen>
    );
  }
  if (booking.status !== "completed" || booking.rating) {
    return (
      <Screen>
        <Text style={styles.title}>
          {booking.rating ? "Rating saved" : "Rating unavailable"}
        </Text>
        <Text style={styles.body}>
          {booking.rating
            ? `You rated ${booking.sitterName} ${booking.rating.score} out of 5.`
            : "Confirm this booking is completed before rating the sitter."}
        </Text>
        <PrimaryButton
          label="View booking status"
          onPress={() =>
            router.dismissTo({
              pathname: "/bookings/status/[id]",
              params: { id: booking.id },
            })
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.dismissTo({
            pathname: "/bookings/status/[id]",
            params: { id: booking.id },
          })
        }
        style={styles.back}
      >
        <Ionicons name="arrow-back" size={19} color={colors.primary} />
        <Text style={styles.backText}>Booking status</Text>
      </Pressable>
      <Text style={styles.eyebrow}>COMPLETED BOOKING</Text>
      <Text style={styles.title}>Rate {booking.sitterName}</Text>
      <View style={styles.summary}>
        <Text style={styles.summaryLabel}>Service completed</Text>
        <Text style={styles.summaryValue}>{booking.serviceName}</Text>
        <Text style={styles.body}>{formatBookingDates(booking.dates, booking.overnightStay)}</Text>
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>How reliable was your sitter?</Text>
        <Text style={styles.body}>Rate this completed care request once.</Text>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((value) => (
            <MotionPressable
              key={value}
              accessibilityLabel={`Rate ${booking.sitterName} ${value} ${value === 1 ? "star" : "stars"}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: score === value }}
              disabled={saving}
              onPress={() => {
                setScore(value);
                setError(null);
              }}
              style={styles.starButton}
            >
              <Ionicons
                name={value <= score ? "star" : "star-outline"}
                size={29}
                color={colors.warning}
              />
            </MotionPressable>
          ))}
        </View>
        <TextInput
          accessibilityLabel="Rating comment"
          value={comment}
          onChangeText={setComment}
          editable={!saving}
          multiline
          maxLength={500}
          placeholder="What went well? (optional)"
          placeholderTextColor={colors.textMuted}
          style={styles.ratingInput}
        />
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        <PrimaryButton
          label={saving ? "Saving…" : "Save rating"}
          busy={saving}
          disabled={saving}
          onPress={() => {
            void submit();
          }}
        />
      </View>
    </Screen>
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
  body: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  summary: {
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginTop: spacing.md,
  },
  summaryLabel: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 12,
  },
  summaryValue: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 16,
  },
  section: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginTop: spacing.xl,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
  },
  stars: { flexDirection: "row", gap: spacing.xs },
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
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 14 },
});
