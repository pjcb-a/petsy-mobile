import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandMark } from "@/components/branding/BrandMark";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

const steps = [
  { icon: "search-outline", title: "Explore care", detail: "Browse sitter profiles, services, and pet businesses before joining." },
  { icon: "person-add-outline", title: "Create your space", detail: "Choose pet owner, sitter, or business owner after signing up." },
  { icon: "calendar-outline", title: "Plan with confidence", detail: "Add your pet when you’re ready, then send a care request." },
] as const;

export function WelcomeScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 840;
  const { role } = useRole();
  const scroll = useRef<ScrollView>(null);
  const [howOffset, setHowOffset] = useState(0);
  const appRoute = role === "owner" ? "/home" : role === "sitter" ? "/sitters/home" : role === "pet-business" ? "/business/home" : "/browse";

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView ref={scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.shell}>
          <View style={styles.header}>
            <BrandMark />
            {desktop ? <View style={styles.headerLinks}>
              <Pressable accessibilityRole="button" onPress={() => router.push("/sitters")} style={styles.navLink}><Text style={styles.navText}>Find sitters</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => router.push("/stores")} style={styles.navLink}><Text style={styles.navText}>Pet businesses</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => scroll.current?.scrollTo({ y: howOffset, animated: true })} style={styles.navLink}><Text style={styles.navText}>How it works</Text></Pressable>
            </View> : null}
            <View style={styles.headerActions}>
              <Pressable accessibilityRole="button" onPress={() => router.push("/sign-in")} style={styles.navLink}><Text style={styles.navText}>Sign in</Text></Pressable>
              {desktop ? <Pressable accessibilityRole="button" onPress={() => router.push("/sign-up")} style={styles.headerJoin}><Text style={styles.headerJoinText}>Join Petsy</Text></Pressable> : null}
            </View>
          </View>

          <View style={[styles.hero, desktop && styles.heroDesktop]}>
            <View style={styles.heroCopy}>
              <View style={styles.eyebrow}><Ionicons name="paw" color={colors.primary} size={16} /><Text style={styles.eyebrowText}>GOOD CARE, HAPPY PAWS</Text></View>
              <Text style={[styles.heroTitle, desktop && styles.heroTitleDesktop]}>Good care starts with a good fit.</Text>
              <Text style={styles.heroDescription}>Find pet sitters and local pet businesses in one friendly place. Explore first, then create an account when you’re ready to request care.</Text>
              <View style={styles.heroActions}>
                <Pressable accessibilityRole="button" onPress={() => router.push(appRoute)} style={styles.primaryAction}><Text style={styles.primaryActionText}>{role ? "Open my app" : "Explore as a visitor"}</Text><Ionicons name="arrow-forward" size={19} color={colors.textOnPrimary} /></Pressable>
                <Pressable accessibilityRole="button" onPress={() => router.push("/sign-up")} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Create an account</Text></Pressable>
              </View>
              <Text style={styles.heroNote}>Browse sitter and business previews without signing in.</Text>
            </View>
            <View style={styles.art} accessible accessibilityLabel="Pet care illustration">
              <View style={styles.artCircle}><Ionicons name="paw" color={colors.primary} size={desktop ? 122 : 92} /></View>
              <View style={styles.artBadgeTop}><Ionicons name="heart" size={20} color={colors.error} /><Text style={styles.artBadgeText}>Care for every paw</Text></View>
              <View style={styles.artBadgeBottom}><Ionicons name="location-outline" size={20} color={colors.primary} /><Text style={styles.artBadgeText}>Explore around Naga</Text></View>
              <View style={styles.artSpark}><Ionicons name="sparkles" size={26} color={colors.warning} /></View>
            </View>
          </View>

          <View style={styles.quickLinks}>
            <Pressable accessibilityRole="button" onPress={() => router.push("/sitters")} style={styles.quickLink}><View style={styles.quickIcon}><Ionicons name="paw-outline" size={25} color={colors.primary} /></View><View style={styles.quickCopy}><Text style={styles.quickTitle}>Find a pet sitter</Text><Text style={styles.quickDetail}>Meet people who offer care</Text></View><Ionicons name="arrow-forward" size={19} color={colors.primary} /></Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push("/stores")} style={styles.quickLink}><View style={styles.quickIcon}><Ionicons name="storefront-outline" size={25} color={colors.primary} /></View><View style={styles.quickCopy}><Text style={styles.quickTitle}>Explore pet businesses</Text><Text style={styles.quickDetail}>Discover services nearby</Text></View><Ionicons name="arrow-forward" size={19} color={colors.primary} /></Pressable>
          </View>

          <View onLayout={(event) => setHowOffset(event.nativeEvent.layout.y)} style={styles.how}>
            <Text style={styles.sectionEyebrow}>YOUR JOURNEY</Text>
            <Text style={styles.sectionTitle}>Start exploring in three simple steps.</Text>
            <View style={[styles.steps, desktop && styles.stepsDesktop]}>
              {steps.map((step, index) => <View key={step.title} style={styles.step}><View style={styles.stepIcon}><Ionicons name={step.icon} color={colors.primary} size={25} /></View><Text style={styles.stepNumber}>0{index + 1}</Text><Text style={styles.stepTitle}>{step.title}</Text><Text style={styles.stepDetail}>{step.detail}</Text></View>)}
            </View>
          </View>

          <View style={[styles.finalCard, desktop && styles.finalCardDesktop]}>
            <View style={styles.finalCopy}><Text style={styles.finalTitle}>Ready to make tails wag?</Text><Text style={styles.finalDetail}>Explore the app now, or join when you’re ready to plan care for your pets.</Text></View>
            <Pressable accessibilityRole="button" onPress={() => router.push("/browse")} style={styles.finalAction}><Text style={styles.finalActionText}>Visit the app</Text><Ionicons name="arrow-forward" size={18} color={colors.text} /></Pressable>
          </View>
          <View style={styles.footer}><BrandMark compact /><Text style={styles.footerText}>Good care, happy paws.</Text></View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  shell: { width: "100%", maxWidth: 1260, alignSelf: "center", paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  header: { minHeight: 78, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  headerLinks: { flexDirection: "row", alignItems: "center", gap: spacing.xl },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  navLink: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.xs },
  navText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  headerJoin: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: colors.primary },
  headerJoinText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 13 },
  hero: { paddingVertical: spacing.huge, gap: spacing.xxxl },
  heroDesktop: { minHeight: 530, flexDirection: "row", alignItems: "center", gap: spacing.section },
  heroCopy: { flex: 1, gap: spacing.lg },
  eyebrow: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.primarySoft, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill },
  eyebrowText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  heroTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 42, lineHeight: 48, letterSpacing: -1.6, maxWidth: 620 },
  heroTitleDesktop: { fontSize: 64, lineHeight: 69, letterSpacing: -2.4 },
  heroDescription: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 17, lineHeight: 27, maxWidth: 540 },
  heroActions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm },
  primaryAction: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.md, borderRadius: radius.button, backgroundColor: colors.primary, paddingHorizontal: spacing.xl },
  primaryActionText: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 15 },
  secondaryAction: { minHeight: 54, justifyContent: "center", borderWidth: 1, borderColor: colors.primary, borderRadius: radius.button, paddingHorizontal: spacing.xl, backgroundColor: colors.surface },
  secondaryActionText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 15 },
  heroNote: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  art: { flex: 1, minHeight: 320, maxWidth: 480, width: "100%", alignSelf: "center", alignItems: "center", justifyContent: "center", borderRadius: 36, backgroundColor: colors.primarySoft, overflow: "hidden" },
  artCircle: { width: 246, height: 246, borderRadius: 123, alignItems: "center", justifyContent: "center", backgroundColor: colors.secondary, borderWidth: 10, borderColor: colors.surface },
  artBadgeTop: { position: "absolute", top: 32, right: 14, flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface },
  artBadgeBottom: { position: "absolute", bottom: 30, left: 12, flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface },
  artBadgeText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 12 },
  artSpark: { position: "absolute", left: 23, top: 37 },
  quickLinks: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  quickLink: { flexGrow: 1, flexBasis: 260, minHeight: 94, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card },
  quickIcon: { width: 48, height: 48, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft, borderRadius: radius.input },
  quickCopy: { flex: 1, gap: spacing.xs },
  quickTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  quickDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  how: { paddingTop: spacing.section, paddingBottom: spacing.huge, gap: spacing.md },
  sectionEyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 32, lineHeight: 38, maxWidth: 620 },
  steps: { gap: spacing.md, marginTop: spacing.lg },
  stepsDesktop: { flexDirection: "row" },
  step: { flex: 1, minHeight: 198, padding: spacing.xl, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  stepIcon: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.input, backgroundColor: colors.primarySoft },
  stepNumber: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 12 },
  stepTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 19 },
  stepDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 20 },
  finalCard: { padding: spacing.xxl, borderRadius: radius.modal, backgroundColor: colors.secondary, gap: spacing.xl },
  finalCardDesktop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  finalCopy: { flex: 1, gap: spacing.sm },
  finalTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 26 },
  finalDetail: { color: colors.text, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  finalAction: { alignSelf: "flex-start", minHeight: 48, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.xl, borderRadius: radius.pill, backgroundColor: colors.surface },
  finalActionText: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 14 },
  footer: { minHeight: 92, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  footerText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
});
