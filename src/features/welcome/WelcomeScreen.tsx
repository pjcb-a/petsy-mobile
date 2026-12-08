import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  FadeInDown,
  FadeOutUp,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { MotionReveal } from "@/components/ui/MotionReveal";
import { useAuth } from "@/features/auth/AuthStore";
import { useRole } from "@/features/roles/RoleStore";
import { useSitterDirectory } from "@/features/sitters/SitterDirectoryStore";
import { petNannyProviderId } from "@/features/sitters/petNannyBranding";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { LandingFooter } from "./LandingFooter";
import { LandingHeroArt } from "./LandingHeroArt";
import { LandingMapArt } from "./LandingMapArt";
import { LandingProviderRecruitment } from "./LandingProviderRecruitment";
import { LandingReviews } from "./LandingReviews";
import { LandingViewportReveal } from "./LandingViewportReveal";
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
  const { width, height } = useWindowDimensions();
  const desktop = width >= 900;
  const narrow = width < 360;
  const compactDesktop = desktop && width < 1100;
  const { role, providerOperational } = useRole();
  const { user } = useAuth();
  const {
    publicSitters: sitters,
    isReady: sittersReady,
    error: sittersError,
  } = useSitterDirectory();
  const petNanny =
    isBackendConfigured && sittersReady && !sittersError && petNannyProviderId
      ? (sitters.find(
          (sitter) =>
            sitter.id === petNannyProviderId &&
            sitter.providerClassification === "organization" &&
            sitter.partnershipStatus === "active_partner",
        ) ?? null)
      : null;
  const accountRoute =
    role === "owner"
      ? "/home"
      : role === "sitter"
        ? providerOperational
          ? "/sitters/home"
          : "/settings"
        : role === "pet-business"
          ? "/stores"
          : role === "admin"
            ? "/admin"
            : user
              ? "/choose-role"
              : "/sign-in";
  const scroll = useRef<ScrollView>(null);
  const [exploreOffset, setExploreOffset] = useState(0);
  const [providerOffset, setProviderOffset] = useState(0);
  const [howOffset, setHowOffset] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<"explore" | "how">(
    "explore",
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [primaryHovered, setPrimaryHovered] = useState(false);
  const [secondaryHovered, setSecondaryHovered] = useState(false);
  const [primaryFocused, setPrimaryFocused] = useState(false);
  const [secondaryFocused, setSecondaryFocused] = useState(false);
  const [visibleSections, setVisibleSections] = useState<
    Record<string, boolean>
  >({});
  const revealPositions = useRef<Record<string, number>>({});
  const revealed = useRef(new Set<string>());
  const scrollPosition = useRef(0);
  const reduceMotion = useReducedMotion();
  const headerProgress = useSharedValue(0);
  const primaryProgress = useSharedValue(0);
  const secondaryProgress = useSharedValue(0);
  useEffect(() => {
    headerProgress.set(
      withTiming(scrolled ? 1 : 0, { duration: reduceMotion ? 0 : 180 }),
    );
  }, [headerProgress, reduceMotion, scrolled]);
  useEffect(() => {
    primaryProgress.set(
      withTiming(primaryHovered || primaryFocused ? 1 : 0, {
        duration: reduceMotion ? 0 : 170,
      }),
    );
  }, [primaryFocused, primaryHovered, primaryProgress, reduceMotion]);
  useEffect(() => {
    secondaryProgress.set(
      withTiming(secondaryHovered || secondaryFocused ? 1 : 0, {
        duration: reduceMotion ? 0 : 170,
      }),
    );
  }, [secondaryFocused, secondaryHovered, secondaryProgress, reduceMotion]);
  const headerStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      headerProgress.get(),
      [0, 1],
      [colors.background, colors.surface],
    ),
    shadowOpacity: headerProgress.get() * 0.1,
    elevation: headerProgress.get() * 5,
  }));
  const primaryHoverStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      primaryProgress.get(),
      [0, 1],
      [colors.primary, colors.primaryHover],
    ),
  }));
  const secondaryHoverStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      secondaryProgress.get(),
      [0, 1],
      [colors.background, colors.primarySoft],
    ),
  }));
  const revealInView = (scrollY: number) => {
    if (Platform.OS === "web") return;
    const threshold = scrollY + Math.max(220, height - 140);
    const newlyVisible = Object.entries(revealPositions.current)
      .filter(([key, top]) => top <= threshold && !revealed.current.has(key))
      .map(([key]) => key);
    if (!newlyVisible.length) return;
    newlyVisible.forEach((key) => revealed.current.add(key));
    setVisibleSections((current) =>
      Object.fromEntries(
        [...Object.keys(current), ...newlyVisible].map((key) => [key, true]),
      ),
    );
  };
  const registerReveal = (key: string, top: number) => {
    revealPositions.current[key] = top;
    revealInView(scrollPosition.current);
  };
  const scrollTo = (offset: number) => {
    setMenuOpen(false);
    scroll.current?.scrollTo({
      y: Math.max(0, offset - spacing.xl),
      animated: true,
    });
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <Animated.View style={[styles.stickyHeader, headerStyle]}>
        <View style={[styles.header, desktop && styles.headerDesktop]}>
          <PetsyLogo variant="primary" showWordmark />
          {desktop ? (
            <View style={styles.headerLinks}>
              <LandingNavLink
                label="Explore"
                active={activeSection === "explore"}
                onPress={() => scrollTo(exploreOffset)}
              />
              <LandingNavLink
                label="How it works"
                active={activeSection === "how"}
                onPress={() => scrollTo(howOffset)}
              />
            </View>
          ) : null}
          <View style={styles.headerActions}>
            {desktop ? (
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel={
                  user ? "Provider opportunities" : "Become a Provider"
                }
                hoverScale={1.025}
                onPress={() => router.push("/providers" as Href)}
                style={styles.providerHeaderAction}
              >
                <Text style={styles.providerHeaderText}>
                  {user ? "Provider opportunities" : "Become a Provider"}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={16}
                  color={colors.textOnPrimary}
                />
              </MotionPressable>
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
            {!desktop ? (
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel={
                  menuOpen ? "Close navigation menu" : "Open navigation menu"
                }
                accessibilityState={{ expanded: menuOpen }}
                onPress={() => setMenuOpen((open) => !open)}
                style={styles.menuToggle}
              >
                <Ionicons
                  name={menuOpen ? "close" : "menu"}
                  size={23}
                  color={colors.primary}
                />
              </MotionPressable>
            ) : null}
          </View>
        </View>
        {!desktop && menuOpen ? (
          <Animated.View
            entering={FadeInDown.duration(220).reduceMotion(
              ReduceMotion.System,
            )}
            exiting={FadeOutUp.duration(160).reduceMotion(ReduceMotion.System)}
            style={styles.mobileMenu}
          >
            <LandingNavLink
              label="Explore"
              active={activeSection === "explore"}
              onPress={() => scrollTo(exploreOffset)}
            />
            <LandingNavLink
              label="How it works"
              active={activeSection === "how"}
              onPress={() => scrollTo(howOffset)}
            />
            <LandingNavLink
              label="Provider opportunities"
              active={false}
              onPress={() => scrollTo(providerOffset)}
            />
            <LandingNavLink
              label="Browse Pet Businesses"
              active={false}
              onPress={() => {
                setMenuOpen(false);
                router.push("/stores");
              }}
            />
            <MotionPressable
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                router.push("/providers" as Href);
              }}
              style={styles.mobileProviderAction}
            >
              <Text style={styles.providerHeaderText}>
                {user ? "Provider opportunities" : "Become a Provider"}
              </Text>
              <Ionicons
                name="arrow-forward"
                size={16}
                color={colors.textOnPrimary}
              />
            </MotionPressable>
          </Animated.View>
        ) : null}
      </Animated.View>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        scrollEventThrottle={16}
        onScroll={(event) => {
          const y = event.nativeEvent.contentOffset.y;
          scrollPosition.current = y;
          revealInView(y);
          setScrolled(y > 12);
          setActiveSection(
            howOffset > 0 && y >= howOffset - 180 ? "how" : "explore",
          );
        }}
      >
        <View style={[styles.shell, desktop && styles.shellDesktop]}>
          <View style={[styles.hero, desktop && styles.heroDesktop]}>
            <View style={[styles.heroCopy, desktop && styles.heroCopyDesktop]}>
              <View
                pointerEvents="none"
                accessible={false}
                style={styles.heroPaw}
              >
                <Ionicons
                  name="paw-outline"
                  size={56}
                  color={colors.primarySoft}
                />
              </View>
              <MotionReveal style={styles.eyebrow}>
                <View style={styles.eyebrowDot} />
                <Text style={styles.eyebrowText}>PET CARE, CLOSE TO HOME</Text>
              </MotionReveal>
              <MotionReveal delay={80}>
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
              </MotionReveal>
              <MotionReveal delay={160}>
                <Text style={styles.heroDescription}>
                  Petsy brings pet sitting and local pet businesses together.
                  Explore trusted care, compare services, and plan around your
                  pet.
                </Text>
              </MotionReveal>
              <MotionReveal delay={240}>
                <View
                  style={[
                    styles.heroActions,
                    !desktop && styles.heroActionsMobile,
                  ]}
                >
                  <Animated.View
                    style={[
                      styles.primaryActionShell,
                      !desktop && styles.primaryActionMobile,
                      primaryHoverStyle,
                    ]}
                  >
                    <MotionPressable
                      accessibilityRole="button"
                      onPress={() => router.push("/sitters")}
                      onHoverIn={() => setPrimaryHovered(true)}
                      onHoverOut={() => setPrimaryHovered(false)}
                      onFocus={() => setPrimaryFocused(true)}
                      onBlur={() => setPrimaryFocused(false)}
                      style={[
                        styles.primaryAction,
                        primaryFocused && styles.actionFocused,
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
                  </Animated.View>
                  <Animated.View
                    style={[styles.secondaryActionShell, secondaryHoverStyle]}
                  >
                    <MotionPressable
                      accessibilityRole="button"
                      onPress={() => router.push("/stores")}
                      onHoverIn={() => setSecondaryHovered(true)}
                      onHoverOut={() => setSecondaryHovered(false)}
                      onFocus={() => setSecondaryFocused(true)}
                      onBlur={() => setSecondaryFocused(false)}
                      style={[
                        styles.secondaryAction,
                        secondaryFocused && styles.actionFocused,
                      ]}
                    >
                      <Text style={styles.secondaryActionText}>
                        Explore pet businesses
                      </Text>
                      <Ionicons
                        name="arrow-forward"
                        size={16}
                        color={colors.primary}
                      />
                    </MotionPressable>
                  </Animated.View>
                </View>
              </MotionReveal>
              {!user ? (
                <MotionReveal delay={320}>
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => router.push("/sign-up")}
                    style={styles.ownerLink}
                  ></Pressable>
                </MotionReveal>
              ) : null}
            </View>
            <MotionReveal
              delay={280}
              style={[
                styles.heroArtReveal,
                desktop && styles.heroArtRevealDesktop,
              ]}
            >
              <LandingHeroArt large={desktop} />
            </MotionReveal>
          </View>

          <View
            onLayout={(event) => {
              const y = event.nativeEvent.layout.y;
              setExploreOffset(y);
              registerReveal("explore", y);
            }}
            style={[styles.explore, desktop && styles.exploreDesktop]}
          >
            <LandingViewportReveal
              nativeVisible={!!visibleSections.explore}
              variant="up"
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
            </LandingViewportReveal>
            <View
              style={[styles.pathCards, desktop && styles.pathCardsDesktop]}
            >
              <LandingViewportReveal
                nativeVisible={!!visibleSections.explore}
                variant="left"
                delay={90}
                style={desktop && styles.pathCardRevealDesktop}
              >
                <MotionPressable
                  accessibilityRole="button"
                  accessibilityLabel="Explore pet sitters"
                  hoverScale={1.012}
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
              </LandingViewportReveal>
              <LandingViewportReveal
                nativeVisible={!!visibleSections.explore}
                variant="right"
                delay={170}
                style={desktop && styles.pathCardRevealDesktop}
              >
                <MotionPressable
                  accessibilityRole="button"
                  accessibilityLabel="Explore pet businesses"
                  hoverScale={1.012}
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
                      <Text style={styles.pathTitle}>
                        Local places to love.
                      </Text>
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
              </LandingViewportReveal>
            </View>
          </View>

          <View
            onLayout={(event) =>
              registerReveal("partner", event.nativeEvent.layout.y)
            }
          >
            <LandingViewportReveal
              nativeVisible={!!visibleSections.partner}
              variant="scale"
            >
              <PetNannyLandingSection
                provider={petNanny}
                desktop={desktop}
                nativeVisible={!!visibleSections.partner}
              />
            </LandingViewportReveal>
          </View>

          <View
            onLayout={(event) => {
              const y = event.nativeEvent.layout.y;
              setProviderOffset(y);
              registerReveal("provider", y);
            }}
          >
            <LandingProviderRecruitment
              desktop={desktop}
              visible={!!visibleSections.provider}
              existingAccount={Boolean(user)}
            />
          </View>

          <View
            onLayout={(event) => {
              const y = event.nativeEvent.layout.y;
              setHowOffset(y);
              registerReveal("how", y);
            }}
            style={[styles.how, desktop && styles.howDesktop]}
          >
            <LandingViewportReveal
              nativeVisible={!!visibleSections.how}
              variant="up"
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
            </LandingViewportReveal>
            <View style={[styles.steps, desktop && styles.stepsDesktop]}>
              {steps.map((step, index) => (
                <LandingViewportReveal
                  key={step.title}
                  nativeVisible={!!visibleSections.how}
                  delay={70 + index * 70}
                  variant="up"
                  style={desktop && styles.stepRevealDesktop}
                >
                  <View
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
                </LandingViewportReveal>
              ))}
            </View>
          </View>

          <View
            onLayout={(event) =>
              registerReveal("reviews", event.nativeEvent.layout.y)
            }
          >
            <LandingViewportReveal
              nativeVisible={!!visibleSections.reviews}
              variant="up"
            >
              <LandingReviews desktop={desktop} />
            </LandingViewportReveal>
          </View>

          <View
            onLayout={(event) =>
              registerReveal("closing", event.nativeEvent.layout.y)
            }
            style={[styles.closing, desktop && styles.closingDesktop]}
          >
            <LandingViewportReveal
              nativeVisible={!!visibleSections.closing}
              variant="up"
              style={desktop && styles.revealCopyDesktop}
            >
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
            </LandingViewportReveal>
            <LandingViewportReveal
              nativeVisible={!!visibleSections.closing}
              delay={100}
              variant="scale"
            >
              <MotionPressable
                accessibilityRole="button"
                onPress={() => router.push("/browse")}
                style={styles.closingAction}
              >
                <Text style={styles.closingActionText}>Explore Petsy</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.text} />
              </MotionPressable>
            </LandingViewportReveal>
          </View>
        </View>
        <View
          onLayout={(event) =>
            registerReveal("footer", event.nativeEvent.layout.y)
          }
        >
          <LandingFooter
            nativeVisible={!!visibleSections.footer}
            petNanny={petNanny}
            onBackToTop={() => scrollTo(0)}
            onProviderOpportunities={() => scrollTo(providerOffset)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LandingNavLink({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const progress = useSharedValue(active ? 1 : 0);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    progress.set(
      withTiming(active ? 1 : 0, { duration: reduceMotion ? 0 : 180 }),
    );
  }, [active, progress, reduceMotion]);
  const underlineStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scaleX: progress.get() }],
  }));
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onHoverIn={() =>
        progress.set(withTiming(1, { duration: reduceMotion ? 0 : 180 }))
      }
      onHoverOut={() =>
        progress.set(
          withTiming(active ? 1 : 0, { duration: reduceMotion ? 0 : 180 }),
        )
      }
      onFocus={() =>
        progress.set(withTiming(1, { duration: reduceMotion ? 0 : 180 }))
      }
      onBlur={() =>
        progress.set(
          withTiming(active ? 1 : 0, { duration: reduceMotion ? 0 : 180 }),
        )
      }
      style={styles.navLink}
    >
      <Text style={[styles.navText, active && styles.navTextActive]}>
        {label}
      </Text>
      <Animated.View style={[styles.navUnderline, underlineStyle]} />
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  shell: {
    width: "100%",
    maxWidth: 1200,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  shellDesktop: { paddingHorizontal: spacing.xxxl },
  stickyHeader: {
    zIndex: 2,
    shadowColor: colors.text,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  header: {
    width: "100%",
    maxWidth: 1200,
    alignSelf: "center",
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerDesktop: {
    minHeight: 80,
    paddingHorizontal: spacing.xxxl,
    gap: spacing.xl,
  },
  headerLinks: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  navLink: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  navText: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  navTextActive: { color: colors.primary },
  navUnderline: {
    height: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    marginTop: 2,
  },
  providerHeaderAction: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  providerHeaderText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 13,
  },
  menuToggle: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  mobileMenu: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  mobileProviderAction: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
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
  heroCopy: { gap: spacing.lg, position: "relative" },
  heroCopyDesktop: { flex: 1 },
  heroPaw: {
    position: "absolute",
    top: -spacing.xxl,
    right: spacing.sm,
    opacity: 0.7,
  },
  heroArtReveal: { width: "100%", alignSelf: "center" },
  heroArtRevealDesktop: { width: "46%" },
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
  primaryActionShell: { borderRadius: radius.pill },
  primaryAction: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
  },
  primaryActionMobile: { width: "100%" },
  actionFocused: {
    outlineColor: colors.focus,
    outlineWidth: 2,
    outlineStyle: "solid",
  },
  primaryActionText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
  secondaryActionShell: { alignSelf: "flex-start", borderRadius: radius.pill },
  secondaryAction: {
    minHeight: 44,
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
  ownerLink: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
  heroProviderLink: {
    alignSelf: "flex-start",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  ownerLinkText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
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
  pathCardsDesktop: { flexDirection: "row" },
  pathCardRevealDesktop: { flex: 1 },
  revealCopyDesktop: { flex: 1 },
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
    backgroundColor: colors.surfaceMuted,
  },
  howDesktop: { marginVertical: spacing.section, padding: spacing.massive },
  howHeading: { gap: spacing.sm },
  steps: { gap: spacing.lg },
  stepsDesktop: { flexDirection: "row", gap: 0 },
  stepRevealDesktop: { flex: 1 },
  step: { flex: 1, gap: spacing.sm },
  stepDesktop: { paddingHorizontal: spacing.xxl },
  stepMobileDivider: {
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  stepDesktopDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.borderStrong,
  },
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
