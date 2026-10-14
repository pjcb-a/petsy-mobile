import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandMark } from "@/components/branding/BrandMark";
import { AppTabBar } from "@/components/navigation/AppTabBar";
import { BusinessCard } from "@/features/businesses/BusinessCard";
import { useBusinesses } from "@/features/businesses/useBusinesses";
import { useBookings } from "@/features/bookings/BookingStore";
import { SitterCard } from "@/features/sitters/SitterCard";
import { useSitters } from "@/features/sitters/useSitters";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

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
  const { bookings, isReady } = useBookings();
  const sitters = useSitters();
  const businesses = useBusinesses();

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
            <Text style={styles.locationText}>Naga City</Text>
          </View>
        </View>

        <Text style={styles.welcome}>Welcome to Petsy.</Text>
        <Text style={styles.subtitle}>What does your pet need today?</Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate("/sitters")}
          style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
        >
          <View style={styles.heroTop}>
            <View style={styles.heroCopy}>
              <Text style={styles.heroEyebrow}>FIND THE RIGHT CARE</Text>
              <Text style={styles.heroTitle}>
                A caring match is a tap away.
              </Text>
            </View>
            <View style={styles.heroMark}>
              <Ionicons color={colors.primary} name="paw" size={29} />
            </View>
          </View>
          <View style={styles.heroAction}>
            <Text style={styles.heroActionText}>Find a sitter</Text>
            <Ionicons color={colors.text} name="arrow-forward" size={18} />
          </View>
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Choose a care need</Text>
        </View>
        <View style={styles.careList}>
          {careOptions.map((option) => (
            <CareOption key={option.title} {...option} />
          ))}
        </View>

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
              {isReady && bookings.length > 0
                ? `${bookings.length} ${bookings.length === 1 ? "request" : "requests"} to track`
                : "Track requests and sitter responses"}
            </Text>
          </View>
          <Ionicons color={colors.text} name="chevron-forward" size={20} />
        </Pressable>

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
        {sitters[0] ? <SitterCard sitter={sitters[0]} /> : <Text style={styles.subtitle}>No pet sitters to show yet.</Text>}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pet businesses</Text>
          <Pressable accessibilityRole="button" onPress={() => router.navigate("/stores")} style={styles.seeAllButton}>
            <Text style={styles.seeAll}>See all</Text>
            <Ionicons color={colors.primary} name="arrow-forward" size={15} />
          </Pressable>
        </View>
        {businesses[0] ? <BusinessCard business={businesses[0]} /> : <Text style={styles.subtitle}>No pet businesses to show yet.</Text>}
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
  pressed: { opacity: 0.78 },
});
