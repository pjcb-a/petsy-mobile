import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandMark } from "@/components/branding/BrandMark";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { MotionReveal } from "@/components/ui/MotionReveal";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { LandingMapArt } from "./LandingMapArt";
import { LandingHeroArt } from "./LandingHeroArt";
import { LandingReviews } from "./LandingReviews";

const steps = [
  { icon: "search-outline", title: "Explore care", detail: "Get to know pet sitters and local businesses around you." },
  { icon: "person-add-outline", title: "Make it yours", detail: "Create your space and tell us a little about your pet." },
  { icon: "calendar-outline", title: "Plan the dates", detail: "Choose care days and send a request when you are ready." },
] as const;

export function WelcomeScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const { role } = useRole();
  const scroll = useRef<ScrollView>(null);
  const [howOffset, setHowOffset] = useState(0);
  const [discoverOffset, setDiscoverOffset] = useState(0);
  const [reviewsOffset, setReviewsOffset] = useState(0);

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView ref={scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.shell}>
          <View style={styles.header}>
            <BrandMark />
            {desktop ? <View style={styles.headerLinks}>
              <Pressable accessibilityRole="button" onPress={() => scroll.current?.scrollTo({ y: discoverOffset, animated: true })} style={styles.navLink}><Text style={styles.navText}>Explore care</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => scroll.current?.scrollTo({ y: howOffset, animated: true })} style={styles.navLink}><Text style={styles.navText}>How it works</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => scroll.current?.scrollTo({ y: reviewsOffset, animated: true })} style={styles.navLink}><Text style={styles.navText}>Reviews</Text></Pressable>
            </View> : null}
            <View style={styles.headerActions}>
              <Pressable accessibilityRole="button" onPress={() => router.push("/sign-in")} style={styles.headerJoin}><Text style={styles.headerJoinText}>Sign in</Text></Pressable>
            </View>
          </View>

          <View style={[styles.hero, desktop && styles.heroDesktop]}>
            <MotionReveal style={[styles.heroCopy, desktop && styles.heroCopyDesktop]}>
              <View style={styles.eyebrow}><Ionicons name="paw" color={colors.primary} size={16} /><Text style={styles.eyebrowText}>LOCAL PET CARE IN NAGA</Text></View>
              <Text accessibilityRole="header" style={[styles.heroTitle, desktop && styles.heroTitleDesktop]}>Good care. <Text style={styles.heroTitleAccent}>Happy paws.</Text></Text>
              <Text style={styles.heroDescription}>Find a pet sitter who fits your routine and explore businesses made for your pet. Take a look around before joining.</Text>
              <View style={styles.heroActions}>
                <MotionPressable accessibilityRole="button" onPress={() => router.push("/browse")} style={styles.primaryAction}><Text style={styles.primaryActionText}>{role ? "Open my app" : "Explore Petsy"}</Text><Ionicons name="arrow-forward" size={19} color={colors.text} /></MotionPressable>
                <Pressable accessibilityRole="button" onPress={() => scroll.current?.scrollTo({ y: howOffset, animated: true })} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>See how it works</Text><Ionicons name="arrow-down" size={16} color={colors.text} /></Pressable>
              </View>
              <Text style={styles.heroNote}>Explore sitter and business previews before signing in.</Text>
            </MotionReveal>
            <LandingHeroArt />
          </View>

          <View onLayout={(event) => setHowOffset(event.nativeEvent.layout.y)} style={styles.how}>
            <Text style={styles.sectionEyebrow}>THE SIMPLE PART</Text>
            <Text accessibilityRole="header" style={styles.sectionTitle}>How it works</Text>
            <Text style={styles.sectionDescription}>A few easy steps from browsing to a care request.</Text>
            <View style={styles.stepsBackdrop} />
            <View style={[styles.steps, desktop && styles.stepsDesktop]}>
              {steps.map((step, index) => <View key={step.title} style={styles.step}><View style={styles.stepNumber}><Text style={styles.stepNumberText}>0{index + 1}</Text></View><View style={styles.stepIcon}><Ionicons name={step.icon} color={colors.primary} size={48} /></View><Text style={styles.stepTitle}>{step.title}</Text><Text style={styles.stepDetail}>{step.detail}</Text></View>)}
            </View>
          </View>

          <View onLayout={(event) => setDiscoverOffset(event.nativeEvent.layout.y)} style={styles.discover}>
            <Text style={styles.sectionEyebrow}>EXPLORE PETSY</Text>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Find the right fit for your pet.</Text>
            <Text style={styles.sectionDescription}>Browse the people and places that help pets feel at home.</Text>
            <View style={[styles.discoverCards, desktop && styles.discoverCardsDesktop]}>
              <MotionPressable accessibilityRole="button" onPress={() => router.push("/sitters")} style={styles.discoverCard}>
                <LandingMapArt />
                <View style={styles.discoverCopy}><Text style={styles.discoverTag}>PET SITTERS</Text><Text style={styles.discoverTitle}>Care for their every day.</Text><Text style={styles.discoverDetail}>Meet sitters, see their services, and find the care that fits.</Text><Text style={styles.discoverLink}>Find a sitter  →</Text></View>
              </MotionPressable>
              <MotionPressable accessibilityRole="button" onPress={() => router.push("/stores")} style={styles.discoverCard}>
                <View style={styles.storeArt}><View style={styles.storeCircle}><Ionicons name="storefront-outline" size={100} color={colors.primary} /></View><View style={styles.storeSpark}><Ionicons name="sparkles" size={27} color={colors.warning} /></View></View>
                <View style={styles.discoverCopy}><Text style={styles.discoverTag}>PET BUSINESSES</Text><Text style={styles.discoverTitle}>Local places to love.</Text><Text style={styles.discoverDetail}>Discover pet services and businesses around Naga.</Text><Text style={styles.discoverLink}>Explore businesses  →</Text></View>
              </MotionPressable>
            </View>
          </View>

          <View onLayout={(event) => setReviewsOffset(event.nativeEvent.layout.y)}><LandingReviews /></View>

          <View style={[styles.finalCard, desktop && styles.finalCardDesktop]}>
            <View style={styles.finalCopy}><Text style={styles.finalEyebrow}>READY WHEN YOU ARE</Text><Text accessibilityRole="header" style={styles.finalTitle}>A happier care routine starts here.</Text><Text style={styles.finalDetail}>Explore first, then create an account when you are ready to request care.</Text></View>
            <MotionPressable accessibilityRole="button" onPress={() => router.push("/browse")} style={styles.finalAction}><Text style={styles.finalActionText}>Explore Petsy</Text><Ionicons name="arrow-forward" size={18} color={colors.text} /></MotionPressable>
          </View>
          <View style={styles.footer}><BrandMark compact /><Text style={styles.footerText}>Good care, happy paws.</Text></View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  scrollContent: { flexGrow: 1 },
  shell: { width: "100%", maxWidth: 1260, alignSelf: "center", paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  header: { minHeight: 78, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  headerLinks: { flexDirection: "row", alignItems: "center", gap: spacing.xxl },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  navLink: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.xs },
  navText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  headerJoin: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.xl, borderRadius: radius.pill, backgroundColor: colors.text },
  headerJoinText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 13 },
  hero: { paddingTop: spacing.huge, paddingBottom: spacing.section, gap: spacing.md },
  heroDesktop: { minHeight: 555, flexDirection: "row", alignItems: "center", gap: spacing.xxxl },
  heroCopy: { gap: spacing.lg },
  heroCopyDesktop: { flex: 1 },
  eyebrow: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.sm },
  eyebrowText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1.3 },
  heroTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 48, lineHeight: 53, letterSpacing: -1.8, maxWidth: 620 },
  heroTitleDesktop: { fontSize: 76, lineHeight: 82, letterSpacing: -3 },
  heroTitleAccent: { color: colors.primary },
  heroDescription: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 17, lineHeight: 27, maxWidth: 540 },
  heroActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xl, marginTop: spacing.sm },
  primaryAction: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.md, borderRadius: radius.pill, backgroundColor: "#ffb627", paddingHorizontal: spacing.xxl },
  primaryActionText: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 15 },
  secondaryAction: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  secondaryActionText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  heroNote: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  how: { position: "relative", alignItems: "center", paddingVertical: spacing.section, gap: spacing.sm },
  sectionEyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1.3, textAlign: "center" },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 34, lineHeight: 41, maxWidth: 620, textAlign: "center", letterSpacing: -1.1 },
  sectionDescription: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, textAlign: "center" },
  stepsBackdrop: { position: "absolute", left: -20, right: -20, top: 250, bottom: 64, borderRadius: radius.modal, backgroundColor: "#ffb627" },
  steps: { width: "100%", gap: spacing.lg, marginTop: spacing.xxxl },
  stepsDesktop: { flexDirection: "row" },
  step: { flex: 1, minHeight: 260, alignItems: "center", padding: spacing.xxl, borderRadius: radius.modal, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.sm, shadowColor: colors.text, shadowOpacity: 0.08, shadowRadius: 14, elevation: 2 },
  stepIcon: { width: 94, height: 94, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: "#fff0cf" },
  stepNumber: { alignSelf: "flex-start", width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: "#fff0cf" },
  stepNumberText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 13 },
  stepTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 19, textAlign: "center" },
  stepDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 20, textAlign: "center" },
  discover: { alignItems: "center", paddingVertical: spacing.section, gap: spacing.sm },
  discoverCards: { width: "100%", gap: spacing.lg, marginTop: spacing.xxxl },
  discoverCardsDesktop: { flexDirection: "row" },
  discoverCard: { flex: 1, overflow: "hidden", borderWidth: 1, borderColor: colors.border, borderRadius: radius.modal, backgroundColor: colors.surface },
  discoverCopy: { gap: spacing.sm, padding: spacing.xxl },
  discoverTag: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1.1 },
  discoverTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 24, lineHeight: 29 },
  discoverDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  discoverLink: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 14, marginTop: spacing.sm },
  storeArt: { minHeight: 320, alignItems: "center", justifyContent: "center", backgroundColor: "#fff0cf", overflow: "hidden" },
  storeCircle: { width: 230, height: 230, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: "#ffb627", borderWidth: 10, borderColor: colors.surface },
  storeSpark: { position: "absolute", top: 37, left: 30 },
  finalCard: { padding: spacing.xxxl, borderRadius: radius.modal, backgroundColor: "#fff0cf", gap: spacing.xl },
  finalCardDesktop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  finalCopy: { flex: 1, gap: spacing.sm },
  finalEyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1.2 },
  finalTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28, lineHeight: 34 },
  finalDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  finalAction: { alignSelf: "flex-start", minHeight: 48, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.xl, borderRadius: radius.pill, backgroundColor: "#ffb627" },
  finalActionText: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 14 },
  footer: { minHeight: 92, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  footerText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
});
