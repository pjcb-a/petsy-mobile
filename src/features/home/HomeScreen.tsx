import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { type ComponentProps, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { useScreenSafeAreaEdges, useUtilityHeaderVisible } from "@/components/navigation/useUtilityHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { isBookingOwner, useBookings } from "@/features/bookings/BookingStore";
import { BookingStatusBadge } from "@/features/bookings/BookingStatusBadge";
import { formatBookingDates } from "@/features/bookings/bookingDates";
import { BusinessCard } from "@/features/businesses/BusinessCard";
import { useBusinesses } from "@/features/businesses/useBusinesses";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { SitterCard } from "@/features/sitters/SitterCard";
import { useSitters } from "@/features/sitters/useSitters";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";

type IconName = ComponentProps<typeof Ionicons>["name"];

const careOptions: {
  title: string;
  detail: string;
  care: string;
  icon: IconName;
}[] = [
  {
    title: "Dog walking & Outings",
    detail: "Walks and outdoor adventures",
    care: "Dog Walking & Outings",
    icon: "walk-outline",
  },
  {
    title: "Overnight Pet sitting",
    detail: "Care and company overnight",
    care: "Overnight-Pet Sitting",
    icon: "moon-outline",
  },
  {
    title: "Home visit Pet sitting",
    detail: "A check-in at home",
    care: "Drop-in visits",
    icon: "home-outline",
  },
];

function CareOption({
  title,
  detail,
  care,
  icon,
}: (typeof careOptions)[number]) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.navigate({ pathname: "/sitters", params: { care } })
      }
      style={({ pressed }) => [styles.careOption, pressed && styles.pressed]}
    >
      <View style={styles.careIcon}>
        <Ionicons color={colors.primary} name={icon} size={23} />
      </View>
      <View style={styles.careText}>
        <Text style={styles.careTitle}>{title}</Text>
        <Text style={styles.careDetail}>{detail}</Text>
      </View>
      <Ionicons color={colors.primary} name="arrow-forward" size={20} />
    </Pressable>
  );
}

function BrowseCardButtons({
  itemName,
  onPrevious,
  onNext,
}: {
  itemName: string;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <View style={styles.browseButtons}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Previous ${itemName}`}
        onPress={onPrevious}
        style={({ pressed }) => [styles.browseButton, pressed && styles.pressed]}
      >
        <Ionicons color={colors.primary} name="chevron-back" size={20} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Next ${itemName}`}
        onPress={onNext}
        style={({ pressed }) => [styles.browseButton, pressed && styles.pressed]}
      >
        <Ionicons color={colors.primary} name="chevron-forward" size={20} />
      </Pressable>
    </View>
  );
}

export function HomeScreen() {
  const hasHeader = useUtilityHeaderVisible();
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { bookings, isReady, error: bookingsError } = useBookings();
  const { owner } = useProfiles();
  const { accountId } = useRole();
  const sitters = useSitters();
  const businesses = useBusinesses();
  const [sitterIndex, setSitterIndex] = useState(0);
  const [businessIndex, setBusinessIndex] = useState(0);
  const displayedSitter = sitters.length ? sitters[sitterIndex % sitters.length] : undefined;
  const displayedBusiness = businesses.length ? businesses[businessIndex % businesses.length] : undefined;
  const ownerBookings = bookings.filter((booking) =>
    isBookingOwner(booking, owner?.email, accountId),
  );
  const pendingCount = ownerBookings.filter((booking) => booking.status === "pending").length;
  const acceptedCount = ownerBookings.filter((booking) => booking.status === "accepted").length;
  const latestBooking = [...ownerBookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.topRow, hasHeader && styles.topRowEnd]}>
          {!hasHeader ? <PetsyLogo variant="primary" size={28} showWordmark /> : null}
          <View style={styles.location}>
            <Ionicons
              color={colors.primary}
              name="location-outline"
              size={15}
            />
            <Text numberOfLines={1} style={styles.locationText}>
              {owner?.address || "Your area"}
            </Text>
          </View>
        </View>

        <Text style={styles.welcome}>What does your pet need today?</Text>

        {owner && owner.pets.length === 0 ? (
          <View style={styles.addPetCard}>
            <View style={styles.addPetIcon}><Ionicons name="paw-outline" size={25} color={colors.primary} /></View>
            <View style={styles.addPetCopy}>
              <Text style={styles.addPetTitle}>Add your first pet</Text>
              <Text style={styles.subtitle}>Create a pet profile when you’re ready to request care.</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/setup-profile", params: { section: "add-pet" } })}
              style={styles.addPetAction}
            >
              <Text style={styles.addPetActionText}>Add pet</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.textOnPrimary} />
            </Pressable>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate("/sitters")}
          style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
        >
          <View style={styles.heroTop}>
            <View style={styles.heroCopy}>
              <Text style={styles.heroEyebrow}>PET CARE</Text>
              <Text style={styles.heroTitle}>
                {sitters.length > 0
                  ? isBackendConfigured ? "Explore sitter profiles near you." : "Find care that fits your pet."
                  : "Sitter listings will appear here."}
              </Text>
            </View>
            <View style={styles.heroMark}>
              <Ionicons color={colors.primary} name="paw" size={29} />
            </View>
          </View>
          <View style={styles.heroAction}>
            <Text style={styles.heroActionText}>Browse sitters</Text>
            <Ionicons color={colors.text} name="arrow-forward" size={18} />
          </View>
        </Pressable>

        {sitters.length > 0 ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{isBackendConfigured ? "Explore care services" : "Choose a care need"}</Text>
            </View>
            <View style={styles.careList}>
              {careOptions.map((option) => (
                <CareOption key={option.title} {...option} />
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See more care services"
              onPress={() => router.navigate("/sitters")}
              style={styles.seeAllButton}
            >
              <Text style={styles.seeAll}>See more care services</Text>
              <Ionicons color={colors.primary} name="arrow-forward" size={15} />
            </Pressable>
          </>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate("/bookings")}
          style={({ pressed }) => [styles.plansCard, pressed && styles.pressed]}
        >
          <View style={styles.plansIcon}>
            <Ionicons color={colors.text} name="calendar-outline" size={25} />
          </View>
          <View style={styles.plansText}>
            <Text style={styles.plansTitle}>Your bookings</Text>
            <Text style={styles.plansDetail}>
              {bookingsError
                ? "Bookings could not be loaded"
                : !isReady
                  ? "Loading bookings…"
                  : ownerBookings.length > 0
                    ? `${pendingCount} pending · ${acceptedCount} accepted · ${ownerBookings.length} total`
                    : "No bookings yet"}
            </Text>
          </View>
          <Ionicons color={colors.text} name="chevron-forward" size={20} />
        </Pressable>

        {isReady && !bookingsError && latestBooking ? <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${latestBooking.serviceName} booking with ${latestBooking.sitterName}`}
          onPress={() => router.push({ pathname: "/bookings/status/[id]", params: { id: latestBooking.id } })}
          style={styles.recentBooking}
        >
          <View style={styles.recentBookingHeading}>
            <Text style={styles.recentBookingTitle}>Latest care request</Text>
            <BookingStatusBadge status={latestBooking.status} />
          </View>
          <Text style={styles.recentBookingText}>{latestBooking.sitterName} · {latestBooking.serviceName}</Text>
          <Text style={styles.recentBookingDetail}>{formatBookingDates(latestBooking.dates, latestBooking.overnightStay)}</Text>
        </Pressable> : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pet sitters</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate("/sitters")}
            style={styles.seeAllButton}
          >
            <Text style={styles.seeAll}>See all</Text>
            <Ionicons color={colors.primary} name="arrow-forward" size={15} />
          </Pressable>
        </View>
        {displayedSitter ? (
          <>
            <SitterCard sitter={displayedSitter} />
            {sitters.length > 1 ? <BrowseCardButtons
              itemName="sitter"
              onPrevious={() => setSitterIndex((index) => (index - 1 + sitters.length) % sitters.length)}
              onNext={() => setSitterIndex((index) => (index + 1) % sitters.length)}
            /> : null}
          </>
        ) : (
          <EmptyState compact icon="paw-outline" title="No sitters available yet" description={isBackendConfigured ? "Published sitter profiles will appear here." : "Sitter profiles created on this device will appear here."} />
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pet businesses</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate("/stores")}
            style={styles.seeAllButton}
          >
            <Text style={styles.seeAll}>See all</Text>
            <Ionicons color={colors.primary} name="arrow-forward" size={15} />
          </Pressable>
        </View>
        {displayedBusiness ? (
          <>
            <BusinessCard business={displayedBusiness} />
            {businesses.length > 1 ? <BrowseCardButtons
              itemName="pet business"
              onPrevious={() => setBusinessIndex((index) => (index - 1 + businesses.length) % businesses.length)}
              onNext={() => setBusinessIndex((index) => (index + 1) % businesses.length)}
            /> : null}
          </>
        ) : (
          <EmptyState compact icon="storefront-outline" title="No businesses available yet" description={isBackendConfigured ? "Published business profiles will appear here." : "Business profiles created on this device will appear here."} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topRowEnd: { justifyContent: "flex-end" },
  location: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    maxWidth: "60%",
  },
  locationText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 11,
  },
  welcome: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 29,
    lineHeight: 34,
    letterSpacing: -0.8,
    marginTop: spacing.xxl,
  },
  addPetCard: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.md,
  },
  addPetIcon: { width: 44, height: 44, borderRadius: radius.input, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  addPetCopy: { flex: 1, minWidth: 170, gap: spacing.xs },
  addPetTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  addPetAction: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.lg },
  addPetActionText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 13 },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 23,
    marginTop: spacing.xs,
  },
  hero: {
    marginTop: spacing.xxl,
    borderRadius: radius.modal,
    backgroundColor: colors.primary,
    padding: spacing.xl,
    gap: spacing.xxl,
  },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  heroCopy: { flex: 1, minWidth: 0 },
  heroMark: {
    width: 54,
    height: 54,
    borderRadius: 17,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  heroEyebrow: {
    color: colors.textOnPrimary,
    opacity: 0.9,
    fontFamily: fontFamily.extrabold,
    fontSize: 10,
    letterSpacing: 1,
  },
  heroTitle: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 24,
    lineHeight: 29,
    marginTop: spacing.sm,
    letterSpacing: -0.8,
  },
  heroAction: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  heroActionText: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 13,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    marginTop: spacing.xxxl,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.3,
  },
  careList: { gap: spacing.sm },
  careOption: {
    width: "100%",
    minHeight: 70,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  careIcon: {
    width: 43,
    height: 43,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
  },
  careText: { flex: 1, gap: 2 },
  careTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
  careDetail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  plansCard: {
    marginTop: spacing.xxl,
    minHeight: 80,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.text,
    backgroundColor: colors.secondary,
  },
  plansIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.surface,
  },
  plansText: { flex: 1, gap: 3 },
  plansTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 16,
  },
  plansDetail: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  recentBooking: { marginTop: spacing.sm, padding: spacing.md, gap: spacing.xs,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.card,
    backgroundColor: colors.surface },
  recentBookingHeading: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  recentBookingTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  recentBookingText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  recentBookingDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  seeAllButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  seeAll: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 13,
  },
  browseButtons: { flexDirection: "row", justifyContent: "center", gap: spacing.md, marginTop: spacing.sm },
  browseButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.78 },
});
