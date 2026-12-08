import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { memo, useCallback, useMemo, useState } from "react";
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
import { LoadingState } from "@/components/ui/LoadingState";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { formatPeso } from "@/features/sitters/model";
import { FilterChip } from "@/features/sitters/FilterChip";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";

import { BookingActions } from "./BookingActions";
import { formatBookingDates } from "./bookingDates";
import { bookingPriceSummary } from "./bookingPricing";
import { bookingScheduleLines } from "./bookingTime";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { isBookingOwner, useBookings, type Booking } from "./BookingStore";

const requestFilters = [
  { label: "All", status: "all" },
  { label: "Pending", status: "pending" },
  { label: "Accepted", status: "accepted" },
  { label: "Declined", status: "declined" },
] as const;
type RequestFilter = (typeof requestFilters)[number]["status"];

const BookingRow = memo(function BookingRow({ booking }: { booking: Booking }) {
  const priceSummary = booking.pricingSnapshot?.totalCentavos === null ? null : bookingPriceSummary(booking);
  const reviewQuote = booking.status === "pending" && booking.ownerQuoteState === "review";
  const hasReceipt = booking.scheduleConfirmed || booking.status === "accepted" || booking.status === "completed";
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardCopy}>
          <Text style={styles.sitterName}>{booking.sitterName}</Text>
          <Text style={styles.service}>{booking.serviceName}</Text>
        </View>
        <BookingStatusBadge status={booking.status} />
      </View>
      <Text style={styles.dates}>{formatBookingDates(booking.dates, booking.overnightStay)}</Text>
      {booking.timePreference ? <Text numberOfLines={2} style={styles.meta}>
        {bookingScheduleLines(booking).slice(0, 2).join(" · ")}
      </Text> : null}
      <Text numberOfLines={2} style={styles.meta}>
        Pets: {booking.pets.map((pet) => pet.name).filter(Boolean).join(", ") ||
          `${booking.petCount} ${booking.petCount === 1 ? "pet" : "pets"}`}
      </Text>
      {booking.acceptedQuotation && booking.status !== "draft" ? <Text style={styles.dates}>
        Accepted quotation: {formatPeso(booking.acceptedQuotation.totalCentavos / 100)}
      </Text> : priceSummary && booking.status !== "draft" ? <Text style={styles.dates}>
        {booking.status === "pending" ? "Submitted estimate" : "Recorded amount"}: {formatPeso(priceSummary.total)}
      </Text> : null}
      {booking.pricingSnapshot?.totalCentavos === null ? <Text style={styles.meta}>Provider quotation required</Text> : null}
      {reviewQuote ? <Text style={styles.dates}>Quotation ready for your approval</Text> : null}
      {booking.status === "pending" && booking.ownerQuoteState === "approved" ? <Text style={styles.meta}>Waiting for sitter confirmation</Text> : null}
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
                pathname: hasReceipt ? "/bookings/receipt/[id]" : "/bookings/status/[id]",
                params: { id: booking.id },
              })
            }
            style={styles.detailsButton}
          >
            <Text style={styles.detailsText}>{hasReceipt ? "View receipt" : reviewQuote ? "Review quotation" : "View status"}</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.primary} />
          </Pressable>
          {booking.status === "pending" || booking.status === "accepted" ? (
            <BookingActions booking={booking} />
          ) : null}
        </View>
      )}
    </View>
  );
});

type BookingListItem =
  | { kind: "booking"; booking: Booking }
  | { kind: "completed-heading" }
  | { kind: "empty-requests" };

function BookingSeparator() {
  return <View style={styles.separator} />;
}

export function BookingsScreen() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { bookings, isReady, error, syncError, retryLoad } = useBookings();
  const { owner } = useProfiles();
  const { accountId } = useRole();
  const [selectedFilter, setSelectedFilter] = useState<RequestFilter>("all");
  const { requests, completed } = useMemo(() => {
    const requests: Booking[] = [];
    const completed: Booking[] = [];
    for (const booking of bookings) {
      if (
        booking.ownerAccountId
          ? booking.ownerAccountId !== accountId
          : !isBookingOwner(booking, owner?.email, accountId)
      )
        continue;
      if (booking.status === "completed") completed.push(booking);
      else requests.push(booking);
    }
    completed.sort((first, second) =>
      (second.completedAt ?? "").localeCompare(first.completedAt ?? ""),
    );
    return { requests, completed };
  }, [bookings, owner?.email, accountId]);
  const visibleRequests = useMemo(
    () =>
      selectedFilter === "all"
        ? requests
        : requests.filter((booking) => booking.status === selectedFilter),
    [requests, selectedFilter],
  );
  const listItems = useMemo<BookingListItem[]>(
    () => [
      ...(visibleRequests.length
        ? visibleRequests.map((booking) => ({
            kind: "booking" as const,
            booking,
          }))
        : [{ kind: "empty-requests" as const }]),
      { kind: "completed-heading" },
      ...completed.map((booking) => ({ kind: "booking" as const, booking })),
    ],
    [visibleRequests, completed],
  );
  const renderItem = useCallback(
    ({ item }: { item: BookingListItem }) => {
      if (item.kind === "booking") return <BookingRow booking={item.booking} />;
      if (item.kind === "completed-heading")
        return (
          <View style={styles.completedSection}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Completed bookings
            </Text>
            {completed.length === 0 ? (
              <Text style={styles.subtitle}>No completed bookings yet.</Text>
            ) : null}
          </View>
        );
      if (selectedFilter !== "all")
        return (
          <EmptyState icon="calendar-outline" title={`No ${selectedFilter} requests`} description="Choose another status to view requests." />
        );
      if (completed.length > 0)
        return (
          <EmptyState icon="calendar-outline" title="No current requests" description="Your completed bookings are below." />
        );
      return (
        <EmptyState icon="calendar-outline" title="No booking requests yet" description="Explore sitters and choose dates that work for your pet." actionLabel="Find a sitter" onAction={() => router.navigate("/sitters")} />
      );
    },
    [completed.length, selectedFilter],
  );

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <FlatList
        data={isReady && !error ? listItems : []}
        keyExtractor={(item) =>
          item.kind === "booking" ? item.booking.id : item.kind
        }
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={BookingSeparator}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.eyebrow}>YOUR BOOKINGS</Text>
            <Text style={styles.title}>Care requests</Text>
            <Text style={styles.subtitle}>
              Track each request as it moves from pending to a sitter response.
            </Text>
            {isBackendConfigured ? <Pressable accessibilityRole="button"
              onPress={() => { void retryLoad(); }} style={styles.refreshButton}>
              <Text style={styles.refreshText}>Refresh bookings</Text>
            </Pressable> : null}
            {syncError ? <Text accessibilityRole="alert" style={styles.errorText}>{syncError}</Text> : null}
            <View style={styles.filters}>
              {requestFilters.map((filter) => (
                <FilterChip
                  key={filter.status}
                  label={filter.label}
                  selected={selectedFilter === filter.status}
                  onPress={() => setSelectedFilter(filter.status)}
                />
              ))}
            </View>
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
            <LoadingState label="Loading care requests…" />
          ) : null
        }
        renderItem={renderItem}
      />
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
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  header: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  refreshButton: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  refreshText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.sm,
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
  completedSection: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md,
    marginTop: spacing.xxxl,
    paddingTop: spacing.xl,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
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
  meta: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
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
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
});
