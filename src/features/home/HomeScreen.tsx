import Ionicons from "@expo/vector-icons/Ionicons";
import { Link } from "expo-router";
import type { ComponentProps } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandMark } from "@/components/branding/BrandMark";
import { AppTabBar } from "@/components/navigation/AppTabBar";
import { useRequestStore } from "@/features/requests/RequestStore";
import { SitterCard } from "@/features/sitters/SitterCard";
import { sampleSitters } from "@/features/sitters/sampleSitters";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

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
    <Link href={{ pathname: "/sitters", params: { care } }} asChild>
      <Pressable
        accessibilityRole="button"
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
    </Link>
  );
}

export function HomeScreen() {
  const { drafts, isReady } = useRequestStore();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <BrandMark compact />
          <View style={styles.location}>
            <Ionicons
              color={colors.primary}
              name="location-outline"
              size={15}
            />
            <Text style={styles.locationText}>Metro Manila</Text>
          </View>
        </View>

        <Text style={styles.welcome}>Welcome to Petsy.</Text>
        <Text style={styles.subtitle}>What does your pet need today?</Text>

        <Link href="/sitters" asChild>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
          >
            <Text style={styles.heroEyebrow}>FIND THE RIGHT CARE</Text>
            <Text style={styles.heroTitle}>A caring match is a tap away.</Text>
            <View style={styles.heroAction}>
              <Text style={styles.heroActionText}>Find a sitter</Text>
              <Ionicons color={colors.text} name="arrow-forward" size={18} />
            </View>
          </Pressable>
        </Link>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Choose a care need</Text>
          <Text style={styles.sectionHint}>Start with what fits</Text>
        </View>
        <View style={styles.careList}>
          {careOptions.map((option) => (
            <CareOption key={option.title} {...option} />
          ))}
        </View>

        <Link href="/requests" asChild>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.plansCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.plansIcon}>
              <Ionicons color={colors.text} name="calendar-outline" size={25} />
            </View>
            <View style={styles.plansText}>
              <Text style={styles.plansTitle}>Your care plans</Text>
              <Text style={styles.plansDetail}>
                {isReady && drafts.length > 0
                  ? `${drafts.length} saved ${drafts.length === 1 ? "request" : "requests"}`
                  : "Keep the details ready for later"}
              </Text>
            </View>
            <Ionicons color={colors.text} name="chevron-forward" size={20} />
          </Pressable>
        </Link>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Get to know a sitter</Text>
          <Link href="/sitters" style={styles.seeAll}>
            See all
          </Link>
        </View>
        <SitterCard sitter={sampleSitters[0]} />
      </ScrollView>
      <AppTabBar active="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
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
    marginTop: spacing.xxxl,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 23,
    marginTop: spacing.xs,
  },
  hero: {
    minHeight: 250,
    marginTop: spacing.xxl,
    borderRadius: radius.modal,
    backgroundColor: colors.primary,
    padding: spacing.xl,
    overflow: "hidden",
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
    fontSize: 26,
    lineHeight: 30,
    maxWidth: 235,
    marginTop: spacing.sm,
    letterSpacing: -0.8,
  },
  heroAction: {
    position: "absolute",
    left: spacing.xl,
    bottom: spacing.xl,
    zIndex: 1,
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
  heroArt: {
    position: "absolute",
    width: 176,
    height: 180,
    right: -12,
    bottom: -8,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "baseline",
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
  sectionHint: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  careList: { gap: spacing.sm },
  careOption: {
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
    minHeight: 85,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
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
  seeAll: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 13,
  },
  pressed: { opacity: 0.78 },
});
