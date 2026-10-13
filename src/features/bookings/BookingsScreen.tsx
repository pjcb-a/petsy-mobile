import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { BookingActions } from "./BookingActions";
import { formatBookingDates } from "./bookingDates";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { useBookings, type Booking } from "./BookingStore";

function BookingRow({ booking }: { booking: Booking }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardCopy}>
          <Text style={styles.sitterName}>{booking.sitterName}</Text>
          <Text style={styles.service}>{booking.serviceName}</Text>
        </View>
        <BookingStatusBadge status={booking.status} />
      </View>
      <Text style={styles.dates}>{formatBookingDates(booking.dates)}</Text>
      {booking.status === "draft" ? (
        <View style={styles.draftActions}>
          <Text style={styles.note}>
            Saved before booking requests were added. Start a new request to
            include your contact details.
          </Text>
          <View style={styles.draftAction}>
            <BookingActions booking={booking} />
          </View>
        </View>
      ) : (
        <View style={styles.cardActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.navigate({
                pathname: "/bookings/status/[id]",
                params: { id: booking.id },
              })
            }
            style={styles.detailsButton}
          >
            <Text style={styles.detailsText}>View status</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.primary} />
          </Pressable>
          <BookingActions booking={booking} />
        </View>
      )}
    </View>
  );
}

export function BookingsScreen() {
  const { bookings, isReady, error, retryLoad } = useBookings();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <FlatList
        data={isReady ? bookings : []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.eyebrow}>YOUR BOOKINGS</Text>
            <Text style={styles.title}>Care requests</Text>
            <Text style={styles.subtitle}>
              Track each request as it moves from pending to a sitter response.
            </Text>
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
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.empty}>
              <Ionicons
                name="calendar-outline"
                color={colors.primary}
                size={30}
              />
              <Text style={styles.emptyTitle}>No booking requests yet</Text>
              <Text style={styles.subtitle}>
                Explore sitters and choose dates that work for your pet.
              </Text>
              <PrimaryButton
                label="Find a sitter"
                onPress={() => router.navigate("/sitters")}
              />
            </View>
          )
        }
        renderItem={({ item }) => <BookingRow booking={item} />}
      />
      <AppTabBar active="bookings" mode="owner" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  header: {
    gap: spacing.sm,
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
    fontSize: 29,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  separator: {
    height: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  cardCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  sitterName: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 17,
  },
  service: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  dates: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  detailsButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.sm,
  },
  detailsText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  draftActions: { gap: spacing.sm },
  draftAction: { alignItems: "flex-end" },
  note: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  empty: {
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 17,
  },
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
});
