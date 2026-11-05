import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState, type ComponentProps } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandMark } from "@/components/branding/BrandMark";
import { AppTabBar } from "@/components/navigation/AppTabBar";
import { isBookingOwner, useBookings } from "@/features/bookings/BookingStore";
import { BusinessCard } from "@/features/businesses/BusinessCard";
import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import { useBusinesses } from "@/features/businesses/useBusinesses";
import {
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { useRole, type AppRole } from "@/features/roles/RoleStore";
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
    title: "Drop-in visits",
    detail: "A check-in at home",
    care: "Drop-in visits",
    icon: "home-outline",
  },
  {
    title: "Overnight care",
    detail: "Company while away",
    care: "Overnight care",
    icon: "moon-outline",
  },
  {
    title: "Dog walking",
    detail: "A good little outing",
    care: "Dog walking",
    icon: "walk-outline",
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

export function HomeScreen() {
  const { bookings, isReady, error: bookingsError } = useBookings();
  const { owner, sitter, business } = useProfiles();
  const { accountId, chooseRole } = useRole();
  const [switchingTo, setSwitchingTo] = useState<AppRole | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const sitters = useSitters();
  const businesses = useBusinesses();
  const ownerBookingCount = bookings.filter((booking) =>
    isBookingOwner(booking, owner?.email, accountId),
  ).length;

  async function joinAs(nextRole: "sitter" | "pet-business") {
    if (switchingTo) return;
    if (!accountId) {
      setRoleError("Your profile is still loading. Please try again.");
      return;
    }
    setSwitchingTo(nextRole);
    setRoleError(null);
    try {
      await chooseRole(nextRole);
      router.replace(
        nextRole === "sitter"
          ? hasCompleteSitterProfile(sitter)
            ? "/sitters/home"
            : "/setup-profile"
          : hasCompleteBusinessProfile(business) &&
              business?.ownerAccountId === accountId
            ? "/business/home"
            : "/setup-profile",
      );
    } catch {
      setRoleError("Could not switch roles. Please try again.");
      setSwitchingTo(null);
    }
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <BrandMark compact />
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
                  : ownerBookingCount > 0
                    ? `${ownerBookingCount} ${ownerBookingCount === 1 ? "request" : "requests"} to track`
                    : "No bookings yet"}
            </Text>
          </View>
          <Ionicons color={colors.text} name="chevron-forward" size={20} />
        </Pressable>

        <View style={styles.opportunityCard}>
          <View style={styles.opportunityIcon}>
            <Ionicons
              color={colors.primary}
              name="storefront-outline"
              size={26}
            />
          </View>
          <Text style={styles.opportunityTitle}>
            Interested in pet sitting or own a pet business?
          </Text>

          {roleError ? (
            <Text accessibilityRole="alert" style={styles.opportunityError}>
              {roleError}
            </Text>
          ) : null}
          <View style={styles.opportunityActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: switchingTo !== null }}
              disabled={switchingTo !== null}
              onPress={() => {
                void joinAs("sitter");
              }}
              style={({ pressed }) => [
                styles.opportunityPrimary,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.opportunityPrimaryText}>
                {switchingTo === "sitter"
                  ? "Opening sitter setup…"
                  : "Create sitter profile"}
              </Text>
              <Ionicons
                color={colors.textOnPrimary}
                name="arrow-forward"
                size={18}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: switchingTo !== null }}
              disabled={switchingTo !== null}
              onPress={() => {
                void joinAs("pet-business");
              }}
              style={({ pressed }) => [
                styles.opportunitySecondary,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.opportunitySecondaryText}>
                {switchingTo === "pet-business"
                  ? "Opening business setup…"
                  : "Create business profile"}
              </Text>
              <Ionicons color={colors.primary} name="arrow-forward" size={18} />
            </Pressable>
          </View>
        </View>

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
        {sitters[0] ? (
          <SitterCard sitter={sitters[0]} />
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons color={colors.primary} name="paw-outline" size={24} />
            <Text style={styles.emptyTitle}>No sitters available yet</Text>
            <Text style={styles.subtitle}>
              Sitter profiles created here will appear in this list.
            </Text>
          </View>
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
        {businesses[0] ? (
          <BusinessCard business={businesses[0]} />
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons color={colors.primary} name="storefront-outline" size={24} />
            <Text style={styles.emptyTitle}>No businesses available yet</Text>
            <Text style={styles.subtitle}>
              Business profiles created here will appear in this list.
            </Text>
          </View>
        )}
      </ScrollView>
      <AppTabBar active="home" mode="owner" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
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
  emptyCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 16,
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
  opportunityCard: {
    marginTop: spacing.xxxl,
    padding: spacing.xl,
    gap: spacing.md,
    borderRadius: radius.modal,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  opportunityIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  opportunityTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
    lineHeight: 26,
  },
  opportunityError: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  opportunityActions: { gap: spacing.sm, marginTop: spacing.xs },
  opportunityPrimary: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  opportunityPrimaryText: {
    flex: 1,
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  opportunitySecondary: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  opportunitySecondaryText: {
    flex: 1,
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  pressed: { opacity: 0.78 },
});
