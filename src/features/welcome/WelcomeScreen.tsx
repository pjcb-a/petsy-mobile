import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { MotionReveal } from "@/components/ui/MotionReveal";
import { useAuth } from "@/features/auth/AuthStore";
import { useRole } from "@/features/roles/RoleStore";
import { useSitterDirectory } from "@/features/sitters/SitterDirectoryStore";
import { useSitters } from "@/features/sitters/useSitters";
import { petNannyProviderId } from "@/features/sitters/petNannyBranding";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { LandingHeroArt } from "./LandingHeroArt";
import { LandingMapArt } from "./LandingMapArt";
import { LandingReviews } from "./LandingReviews";
import { PetNannyLandingSection } from "./PetNannyLandingSection";

const sunny = "#FBC75C";
const steps = [
  {
    icon: "compass-outline",
    title: "Discover",
    detail: "Find a pet care provider or local pet business.",
  },
  {
    icon: "paw-outline",
    title: "Choose your care",
    detail: "Select your pets and preferred schedules.",
  },
  {
    icon: "calendar-outline",
    title: "Review and request",
    detail: "Review available pricing, then submit a booking request.",
  },
  {
    icon: "checkmark-circle-outline",
    title: "Get confirmation",
    detail: "Your provider reviews the request and confirms the care.",
  },
] as const;

export function WelcomeScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const narrow = width < 360;
  const compactDesktop = desktop && width < 1100;
  const { role, providerOperational } = useRole();
  const { user } = useAuth();
  const sitters = useSitters();
  const { isReady: sittersReady, error: sittersError } = useSitterDirectory();
  const petNanny = isBackendConfigured && sittersReady && !sittersError && petNannyProviderId
    ? sitters.find((sitter) => sitter.id === petNannyProviderId && sitter.providerClassification === "organization"
      && sitter.partnershipStatus === "active_partner") ?? null : null;
  const accountRoute =
    role === "owner"
      ? "/home"
      : role === "sitter"
        ? providerOperational ? "/sitters/home" : "/settings"
        : role === "pet-business"
          ? providerOperational ? "/business/home" : "/settings"
          : role === "admin"
            ? "/admin"
          : user
            ? "/choose-role"
            : "/sign-in";
  const scroll = useRef<ScrollView>(null);
  const [exploreOffset, setExploreOffset] = useState(0);
  const [howOffset, setHowOffset] = useState(0);
  const scrollTo = (offset: number) =>
    scroll.current?.scrollTo({
      y: Math.max(0, offset - spacing.xl),
      animated: true,
    });

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView ref={scroll} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.shell, desktop && styles.shellDesktop]}>
          <View style={styles.header}>
            <PetsyLogo variant="primary" showWordmark />
            {desktop ? (
              <View style={styles.headerLinks}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => scrollTo(exploreOffset)}
                  style={styles.navLink}
                >
                  <Text style={styles.navText}>Explore</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => scrollTo(howOffset)}
                  style={styles.navLink}
                >
                  <Text style={styles.navText}>How it works</Text>
                </Pressable>
              </View>
            ) : null}
            <MotionPressable
              accessibilityRole="button"
              onPress={() => router.push(accountRoute as Href)}
              style={styles.signIn}
            >
              <Text style={styles.signInText}>
                {role ? "My workspace" : user ? "Finish setup" : "Sign in"}
              </Text>
            </MotionPressable>
          </View>

          <View style={[styles.hero, desktop && styles.heroDesktop]}>
            <MotionReveal
              style={[styles.heroCopy, desktop && styles.heroCopyDesktop]}
            >
              <View style={styles.eyebrow}>
                <View style={styles.eyebrowDot} />
                <Text style={styles.eyebrowText}>PET CARE, CLOSE TO HOME</Text>
              </View>
              <Text
                accessibilityRole="header"
                style={[
                  styles.heroTitle,
                  narrow && styles.heroTitleNarrow,
                  desktop && styles.heroTitleDesktop,
                  compactDesktop && styles.heroTitleCompactDesktop,
                ]}
              >
                Pet care made{"\n"}
                <Text style={styles.heroAccent}>closer to home.</Text>
              </Text>
              <Text style={styles.heroDescription}>
                Petsy brings pet sitting and local pet businesses together. Explore trusted care, compare services, and plan around your pet.
              </Text>
              <View
                style={[
                  styles.heroActions,
                  !desktop && styles.heroActionsMobile,
                ]}
              >
                <MotionPressable
                  accessibilityRole="button"
                  onPress={() => router.push("/sitters")}
                  style={[
                    styles.primaryAction,
                    !desktop && styles.primaryActionMobile,
                  ]}
                >
                  <Text style={styles.primaryActionText}>
                    Discover pet sitting
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={19}
                    color={colors.textOnPrimary}
                  />
                </MotionPressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/stores")}
                  style={styles.secondaryAction}
                >
                  <Text style={styles.secondaryActionText}>Explore pet businesses</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color={colors.primary}
                  />
                </Pressable>
              </View>
              {!user ? <Pressable accessibilityRole="link" onPress={() => router.push("/sign-up")} style={styles.ownerLink}>
                <Text style={styles.ownerLinkText}>New to Petsy? Register as a Pet Owner</Text>
              </Pressable> : null}
            </MotionReveal>
            <LandingHeroArt large={desktop} />
          </View>

          <View
            onLayout={(event) => setExploreOffset(event.nativeEvent.layout.y)}
            style={[styles.explore, desktop && styles.exploreDesktop]}
          >
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionEyebrow}>EXPLORE PETSY</Text>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                Find your kind of care.
              </Text>
              <Text style={styles.sectionDescription}>
                People and places for everyday pet life in Naga.
              </Text>
            </View>
            <View
              style={[styles.pathCards, desktop && styles.pathCardsDesktop]}
            >
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel="Explore pet sitters"
                onPress={() => router.push("/sitters")}
                style={styles.pathCard}
              >
                <LandingMapArt />
                <View style={styles.pathCopy}>
                  <View style={styles.pathText}>
                    <Text style={styles.pathTag}>PET SITTERS</Text>
                    <Text style={styles.pathTitle}>
                      A good fit for your pet.
                    </Text>
                    <Text style={styles.pathDetail}>
                      Browse care options and meet local sitters.
                    </Text>
                  </View>
                  <View style={styles.pathArrow}>
                    <Ionicons
                      name="arrow-forward"
                      size={19}
                      color={colors.primary}
                    />
                  </View>
                </View>
              </MotionPressable>
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel="Explore pet businesses"
                onPress={() => router.push("/stores")}
                style={styles.pathCard}
              >
                <View style={styles.businessArt}>
                  <View style={styles.businessHalo}>
                    <Ionicons
                      name="storefront-outline"
                      size={83}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.businessArtLabel}>
                    <Ionicons
                      name="location-outline"
                      size={15}
                      color={colors.primary}
                    />
                    <Text style={styles.businessArtText}>Around Naga</Text>
                  </View>
                </View>
                <View style={styles.pathCopy}>
                  <View style={styles.pathText}>
                    <Text style={styles.pathTag}>PET BUSINESSES</Text>
                    <Text style={styles.pathTitle}>Local places to love.</Text>
                    <Text style={styles.pathDetail}>
                      Discover services and businesses nearby.
                    </Text>
                  </View>
                  <View style={styles.pathArrow}>
                    <Ionicons
                      name="arrow-forward"
                      size={19}
                      color={colors.primary}
                    />
                  </View>
                </View>
              </MotionPressable>
            </View>
          </View>

          <PetNannyLandingSection provider={petNanny} desktop={desktop} />

          <View
            onLayout={(event) => setHowOffset(event.nativeEvent.layout.y)}
            style={[styles.how, desktop && styles.howDesktop]}
          >
            <View style={styles.howHeading}>
              <Text style={styles.sectionEyebrow}>HOW IT WORKS</Text>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                Simple from the start.
              </Text>
              <Text style={styles.sectionDescription}>
                Four simple steps, from discovery to provider confirmation.
              </Text>
            </View>
            <View style={[styles.steps, desktop && styles.stepsDesktop]}>
              {steps.map((step, index) => (
                <View
                  key={step.title}
                  style={[
                    styles.step,
                    desktop && styles.stepDesktop,
                    index > 0 &&
                      (desktop
                        ? styles.stepDesktopDivider
                        : styles.stepMobileDivider),
                  ]}
                >
                  <View style={styles.stepTop}>
                    <Text style={styles.stepNumber}>0{index + 1}</Text>
                    <Ionicons
                      name={step.icon}
                      color={colors.primary}
                      size={24}
                    />
                  </View>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepDetail}>{step.detail}</Text>
                </View>
              ))}
            </View>
          </View>

          <LandingReviews desktop={desktop} />

          <View style={[styles.providerEntry, desktop && styles.providerEntryDesktop]}>
            <View style={styles.providerEntryCopy}>
              <Text style={styles.sectionEyebrow}>GROW WITH PETSY</Text>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Offer care or grow your pet business.</Text>
              <Text style={styles.sectionDescription}>Pet Business Owners can apply through dedicated onboarding. Pet Sitter applications are currently closed to the public; learn about future opportunities.</Text>
            </View>
            <MotionPressable accessibilityRole="button" onPress={() => router.push("/providers" as Href)} style={styles.providerEntryAction}>
              <Text style={styles.primaryActionText}>Explore provider opportunities</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.textOnPrimary} />
            </MotionPressable>
          </View>

          <View style={[styles.closing, desktop && styles.closingDesktop]}>
            <View style={styles.closingCopy}>
              <Text style={styles.closingEyebrow}>READY WHEN YOU ARE</Text>
              <Text accessibilityRole="header" style={styles.closingTitle}>
                A little more joy starts here.
              </Text>
              <Text style={styles.closingDetail}>
                Explore first. Create an account when you are ready to plan
                care.
              </Text>
            </View>
            <MotionPressable
              accessibilityRole="button"
              onPress={() => router.push("/browse")}
              style={styles.closingAction}
            >
              <Text style={styles.closingActionText}>Explore Petsy</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.text} />
            </MotionPressable>
          </View>
          <View style={styles.footer}>
            <PetsyLogo variant="primary" size={30} showWordmark />
            <View style={styles.footerLinks}>
              <Pressable accessibilityRole="link" onPress={() => router.push("/sitters")}><Text style={styles.footerLink}>Pet sitting</Text></Pressable>
              <Pressable accessibilityRole="link" onPress={() => router.push("/stores")}><Text style={styles.footerLink}>Pet businesses</Text></Pressable>
              <Pressable accessibilityRole="link" onPress={() => router.push("/providers" as Href)}><Text style={styles.footerLink}>For providers</Text></Pressable>
              <Pressable accessibilityRole="link" onPress={() => router.push(accountRoute as Href)}><Text style={styles.footerLink}>{role ? "My workspace" : "Sign in"}</Text></Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  shell: {
    width: "100%",
    maxWidth: 1200,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  shellDesktop: { paddingHorizontal: spacing.xxxl },
  header: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLinks: { flexDirection: "row", alignItems: "center", gap: spacing.xxl },
  navLink: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  navText: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  signIn: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  signInText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  hero: {
    gap: spacing.xxxl,
    paddingTop: spacing.huge,
    paddingBottom: spacing.xxxl,
  },
  heroDesktop: {
    minHeight: 610,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.massive,
    paddingTop: spacing.massive,
    paddingBottom: spacing.section,
  },
  heroCopy: { gap: spacing.lg },
  heroCopyDesktop: { flex: 1 },
  eyebrow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  eyebrowDot: {
    width: 9,
    height: 9,
    borderRadius: radius.pill,
    backgroundColor: sunny,
  },
  eyebrowText: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  heroTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 50,
    lineHeight: 54,
    letterSpacing: -2.3,
  },
  heroTitleNarrow: { fontSize: 42, lineHeight: 46, letterSpacing: -1.8 },
  heroTitleDesktop: { fontSize: 75, lineHeight: 79, letterSpacing: -3.5 },
  heroTitleCompactDesktop: {
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -2.5,
  },
  heroAccent: { color: colors.primary },
  heroDescription: {
    maxWidth: 490,
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 17,
    lineHeight: 26,
  },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    marginTop: spacing.sm,
  },
  heroActionsMobile: {
    alignItems: "stretch",
    flexDirection: "column",
    gap: spacing.sm,
  },
  primaryAction: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  primaryActionMobile: { width: "100%" },
  primaryActionText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
  secondaryAction: {
    minHeight: 44,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  secondaryActionText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  ownerLink: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  ownerLinkText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  explore: { paddingVertical: spacing.xxxl, gap: spacing.xxxl },
  exploreDesktop: { paddingVertical: spacing.section },
  sectionHeading: { gap: spacing.sm },
  sectionEyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.3,
  },
  sectionDescription: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  pathCards: { gap: spacing.lg },
  providerEntry: { gap: spacing.xxl, padding: spacing.xxl, marginTop: spacing.xxxl,
    borderRadius: radius.modal, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  providerEntryDesktop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  providerEntryCopy: { flex: 1, gap: spacing.sm },
  providerEntryAction: { minHeight: 50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm,
    paddingHorizontal: spacing.xl, borderRadius: radius.pill, backgroundColor: colors.primary },
  footer: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between",
    gap: spacing.lg, paddingVertical: spacing.xxxl },
  footerLinks: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  footerLink: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  pathCardsDesktop: { flexDirection: "row" },
  pathCard: {
    flex: 1,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.modal,
    backgroundColor: colors.surface,
  },
  pathCopy: {
    minHeight: 152,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.md,
    padding: spacing.xxl,
  },
  pathText: { flex: 1, gap: spacing.xs },
  pathTag: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 10,
    letterSpacing: 1.3,
  },
  pathTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 23,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  pathDetail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  pathArrow: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  businessArt: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: "#F5EDE3",
  },
  businessHalo: {
    width: 172,
    height: 172,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: sunny,
  },
  businessArtLabel: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  businessArtText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 11,
  },
  how: {
    gap: spacing.xxxl,
    marginVertical: spacing.xxxl,
    padding: spacing.xxl,
    borderRadius: radius.modal,
    backgroundColor: "#EAF4F1",
  },
  howDesktop: { marginVertical: spacing.section, padding: spacing.massive },
  howHeading: { gap: spacing.sm },
  steps: { gap: spacing.lg },
  stepsDesktop: { flexDirection: "row", gap: 0 },
  step: { flex: 1, gap: spacing.sm },
  stepDesktop: { paddingHorizontal: spacing.xxl },
  stepMobileDivider: {
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: "#C9E1DA",
  },
  stepDesktopDivider: { borderLeftWidth: 1, borderLeftColor: "#C9E1DA" },
  stepTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  stepNumber: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 13,
    letterSpacing: 1,
  },
  stepTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 19,
  },
  stepDetail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  closing: {
    gap: spacing.xxl,
    marginTop: spacing.xxxl,
    padding: spacing.xxl,
    borderRadius: radius.modal,
    backgroundColor: colors.primary,
  },
  closingDesktop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.section,
    padding: spacing.massive,
  },
  closingCopy: { flex: 1, gap: spacing.sm },
  closingEyebrow: {
    color: sunny,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  closingTitle: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 31,
    lineHeight: 37,
    letterSpacing: -0.8,
  },
  closingDetail: {
    color: "#DBF0EF",
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  closingAction: {
    alignSelf: "flex-start",
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    backgroundColor: sunny,
  },
  closingActionText: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 14,
  },
});
