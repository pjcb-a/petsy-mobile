import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { LandingViewportReveal } from "./LandingViewportReveal";

const opportunities = [
  {
    title: "Independent Pet Sitter",
    icon: "paw-outline",
    description: "Present your own care services and rates through one sitter profile when public applications open.",
    benefit: "Your own service catalog and provider-level reviews.",
    availability: "Public applications closed",
    action: "Explore sitter opportunities",
    background: colors.primarySoft,
    accent: colors.primary,
    route: "/providers",
  },
  {
    title: "Pet Sitting Organization",
    icon: "people-outline",
    description: "Represent your organization through one provider profile. Your team handles individual sitter assignments outside Petsy.",
    benefit: "One place for services, pricing, and provider-level reviews.",
    availability: "Authorized provisioning only",
    action: "Learn about organization onboarding",
    background: colors.warningSoft,
    accent: colors.warning,
    route: "/providers",
  },
  {
    title: "Pet Business Owner",
    icon: "storefront-outline",
    description: "Introduce your business, location, and services to pet owners through a dedicated provider profile.",
    benefit: "Reach customers looking for local pet businesses.",
    availability: "Public applications open",
    action: "Apply as a Pet Business",
    background: colors.successSoft,
    accent: colors.success,
    route: "/providers/business/register",
  },
] as const;

export function LandingProviderRecruitment({ desktop, visible, existingAccount }: {
  desktop: boolean;
  visible: boolean;
  existingAccount: boolean;
}) {
  return <View style={styles.section}>
    <LandingViewportReveal nativeVisible={visible} variant="up">
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>GROW WITH PETSY</Text>
        <Text accessibilityRole="header" style={styles.title}>Find your provider path.</Text>
        <Text style={styles.description}>Explore the opportunities available now and see how each provider joins Petsy.</Text>
      </View>
    </LandingViewportReveal>
    <View style={[styles.cards, desktop && styles.cardsDesktop]}>
      {opportunities.map((opportunity, index) => {
        const route = existingAccount && opportunity.title === "Pet Business Owner" ? "/providers" : opportunity.route;
        const action = existingAccount && opportunity.title === "Pet Business Owner" ? "View business onboarding" : opportunity.action;
        return <LandingViewportReveal key={opportunity.title} nativeVisible={visible} variant="up" delay={90 + index * 80} style={desktop && styles.cardRevealDesktop}>
          <View style={[styles.card, { borderTopColor: opportunity.accent }]}>
            <View style={[styles.icon, { backgroundColor: opportunity.background }]}>
              <Ionicons name={opportunity.icon} size={25} color={opportunity.accent} />
            </View>
            <Text style={styles.cardTitle}>{opportunity.title}</Text>
            <Text style={styles.cardDescription}>{opportunity.description}</Text>
            <Text style={styles.benefit}>{opportunity.benefit}</Text>
            <Text style={[styles.availability, { color: opportunity.accent }]}>{opportunity.availability}</Text>
            <MotionPressable accessibilityRole="button" accessibilityLabel={action} hoverScale={1.012} onPress={() => router.push(route as Href)} style={styles.action}>
              <Text style={styles.actionText}>{action}</Text>
              <Ionicons name="arrow-forward" size={17} color={colors.textOnPrimary} />
            </MotionPressable>
          </View>
        </LandingViewportReveal>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: spacing.xxl, marginTop: spacing.section },
  heading: { gap: spacing.sm, maxWidth: 650 },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1.5 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 36, lineHeight: 42, letterSpacing: -1.3 },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 23 },
  cards: { gap: spacing.lg },
  cardsDesktop: { flexDirection: "row" },
  cardRevealDesktop: { flex: 1 },
  card: { flex: 1, gap: spacing.md, padding: spacing.xl, borderWidth: 1, borderTopWidth: 4, borderColor: colors.border,
    borderRadius: radius.modal, backgroundColor: colors.surface },
  icon: { width: 50, height: 50, alignItems: "center", justifyContent: "center", borderRadius: radius.card },
  cardTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 20 },
  cardDescription: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  benefit: { color: colors.text, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 20 },
  availability: { fontFamily: fontFamily.bold, fontSize: 12 },
  action: { minHeight: 48, marginTop: "auto", paddingHorizontal: spacing.lg, flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", gap: spacing.sm, borderRadius: radius.button, backgroundColor: colors.primary },
  actionText: { flexShrink: 1, color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 13 },
});
