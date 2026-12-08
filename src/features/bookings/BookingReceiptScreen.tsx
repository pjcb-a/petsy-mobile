import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { LoadingState } from "@/components/ui/LoadingState";
import { MotionReveal } from "@/components/ui/MotionReveal";
import { Screen } from "@/components/ui/Screen";
import { bookingScheduleLines, formatBookingTime } from "@/features/bookings/bookingTime";
import { bookingPriceSummary } from "@/features/bookings/bookingPricing";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { formatPeso } from "@/features/sitters/model";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatBookingDates } from "./bookingDates";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { BookingPriceBreakdown } from "./BookingPriceBreakdown";
import { BookingPaymentDetails } from "./BookingPaymentDetails";
import { isBookingOwner, useBookings } from "./BookingStore";
import { isBackendConfigured } from "@/lib/backendConfig";

export function BookingReceiptScreen({
  bookingId,
}: {
  bookingId: string | undefined;
}) {
  const { bookings, isReady, error, retryLoad } = useBookings();
  const { owner } = useProfiles();
  const { accountId } = useRole();
  const booking = bookings.find((item) => item.id === bookingId && isBookingOwner(item, owner?.email, accountId));
  const priceSummary = booking ? bookingPriceSummary(booking) : null;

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
          <LoadingState label="Loading your request…" />
        )}
      </Screen>
    );
  if (!booking)
    return (
      <Screen bottomNavigation>
        <Text style={styles.title}>Request not found</Text>
        <PrimaryButton
          label="View bookings"
          onPress={() => router.replace("/bookings")}
        />
      </Screen>
    );

  const hasConfirmation = booking.scheduleConfirmed || booking.status === "accepted" || booking.status === "completed";
  return (
    <Screen bottomNavigation>
      <MotionReveal style={styles.icon}>
        <Ionicons name="checkmark" size={40} color={colors.primary} />
      </MotionReveal>
      <Text style={styles.eyebrow}>{hasConfirmation ? "BOOKING RECEIPT" : "BOOKING REQUEST"}</Text>
      <Text accessibilityRole="header" style={styles.title}>{hasConfirmation
        ? booking.status === "cancelled" ? "Booking cancelled" : "Booking confirmed"
        : isBackendConfigured ? "Request sent" : "Request recorded"}</Text>
      <Text style={styles.body}>
        {hasConfirmation ? `Booking with ${booking.sitterName}` : `Your request for ${booking.sitterName} is now in your booking list.`}
      </Text>
      <MotionReveal delay={120} style={styles.summary}>
        <BookingStatusBadge status={booking.status} />
        <Text style={styles.summaryTitle}>{booking.serviceName}</Text>
        {hasConfirmation ? <>
          <Text selectable style={styles.body}>Booking reference: {booking.id}</Text>
          <Text style={styles.summaryTitle}>Confirmed schedule</Text>
          {bookingScheduleLines(booking).map((line, index) => <Text key={index} style={styles.body}>{line}</Text>)}
          <Text style={styles.body}>Times shown in Philippine time</Text>
          {booking.ownerAddress ? <Text selectable style={styles.body}>Care address: {booking.ownerAddress}</Text> : null}
          <BookingPriceBreakdown booking={booking} confirmedOnly />
          {!booking.acceptedQuotation && priceSummary ? <Text style={styles.body}>Recorded service amount: {formatPeso(priceSummary.total)}</Text> : null}
        </> : <>
        {booking.servicePrice !== undefined && booking.serviceUnit ? <Text style={styles.body}>
          Listed rate when requested: {formatPeso(booking.servicePrice)} /{booking.serviceUnit}
        </Text> : null}
        {priceSummary ? <Text style={styles.body}>
          Estimated total for {priceSummary.appointments} {booking.overnightStay ? priceSummary.appointments === 1 ? "night" : "nights" : priceSummary.appointments === 1 ? "appointment" : "appointments"}: {formatPeso(priceSummary.total)}
        </Text> : null}
        <Text style={styles.body}>{formatBookingDates(booking.dates, booking.overnightStay)}</Text>
        {booking.timePreference ? booking.overnightStay || booking.timePreferences || (booking.scheduleEntries?.length ?? 0) > 1
          ? bookingScheduleLines(booking).map((line, index) =>
              <Text key={`${booking.id}-${index}`} style={styles.body}>{line}</Text>)
          : <Text style={styles.body}>Preferred time: {formatBookingTime(booking)}</Text> : null}
        </>}
        <Text style={styles.body}>
          {booking.ownerName} · {booking.pets.map((pet) => pet.name).filter(Boolean).join(", ") ||
            `${booking.petCount} ${booking.petCount === 1 ? "pet" : "pets"}`}
        </Text>
      </MotionReveal>
      <BookingPaymentDetails bookingId={booking.id} status={booking.status} isOwner revision={booking.revision} />
      {!hasConfirmation ? <View style={styles.notice}>
        <Ionicons
          name="information-circle-outline"
          size={20}
          color={colors.primary}
        />
        <Text style={styles.noticeText}>
          {isBackendConfigured
            ? "The sitter can review your request in their account. Petsy checks for responses while the app is open."
            : "This request is saved on this device. It will appear in the sitter workspace here."}
        </Text>
      </View> : null}
      <View style={styles.actions}>
        <PrimaryButton
          label="View booking status"
          onPress={() =>
            router.replace({
              pathname: "/bookings/status/[id]",
              params: { id: booking.id },
            })
          }
        />
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.replace({
              pathname: "/home",
            })
          }
          style={({ pressed }) => [
            styles.homeButton,
            pressed && styles.homePressed,
          ]}
        >
          <Text style={styles.homeText}>Home</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.xxxl,
    marginBottom: spacing.xl,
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
    fontSize: 32,
    lineHeight: 38,
    marginTop: spacing.sm,
  },
  body: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  summary: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginTop: spacing.xxxl,
  },
  summaryTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
  },
  notice: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.input,
    padding: spacing.md,
    marginTop: spacing.xl,
  },
  noticeText: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: {
    gap: spacing.md,
    marginTop: spacing.xxxl,
  },
  homeButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 20,
  },
  homeText: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
  homePressed: {
    color: colors.background,
    backgroundColor: colors.primaryHover,
  },
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    marginBottom: spacing.lg,
  },
});
