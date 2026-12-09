import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { Screen } from "@/components/ui/Screen";
import { LoadingState } from "@/components/ui/LoadingState";
import { AuthPromptModal } from "@/features/auth/AuthPromptModal";
import { useAuth } from "@/features/auth/AuthStore";
import { AvailabilityCalendar } from "@/features/availability/AvailabilityCalendar";
import { useAvailability } from "@/features/availability/AvailabilityStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";
import { useRole } from "@/features/roles/RoleStore";

import { useBookings } from "@/features/bookings/BookingStore";
import { ratingSummary } from "@/features/bookings/ratings";
import { capacityLabel, experienceLabel, formatPeso, hasBookableSitter, serviceDurationMinutes, type CareService } from "./model";
import { SitterRating } from "./SitterRating";
import { CURRENT_SITTER_ID } from "./localSitter";
import { useSitterDirectory } from "./SitterDirectoryStore";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { ProviderIndicators } from "./ProviderIndicators";
import { petNannyLogoFallback, providerExternalLinks } from "./petNannyBranding";
import { PublicProviderCatalog, usePublicProviderCatalog } from "./PublicProviderCatalog";
import { SitterReviews } from "./SitterReviews";
import { sitterLocation, useSitters } from "./useSitters";

function isCareService(service: CareService | { name: string; description: string }): service is CareService {
  return "price" in service && typeof service.price === "number";
}

function servicePriceRange(service: CareService) {
  const rates = Object.values(service.additionalPricing?.sizeRates ?? {});
  if (!rates.length) return null;
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  return min < max ? { min, max } : null;
}

export function SitterProfileScreen({
  sitterId,
}: {
  sitterId: string | undefined;
}) {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const directory = useSitterDirectory();
  const allSitterListings = useSitters();
  const sitter = directory.publicSitters.find((item) => item.id === sitterId)
    ?? (sitterId === CURRENT_SITTER_ID
      ? allSitterListings.find((item) => item.id === sitterId) : undefined);
  const { user } = useAuth();
  const { role, accountId } = useRole();
  const publicProviderId = sitter?.id === CURRENT_SITTER_ID && accountId
    ? `sitter-${accountId}` : sitter?.id ?? "";
  const { catalog: publicCatalog, ready: catalogReady,
    error: catalogError } = usePublicProviderCatalog(publicProviderId);
  const visitor = role === null;
  const { isReady: directoryReady, error: directoryError, retryLoad: retryDirectory, ratings } = directory;
  const {
    bookings,
    isReady: ratingsReady,
    error: ratingsError,
  } = useBookings();
  const rating = sitter ? isBackendConfigured ? ratings[sitter.id] ?? null : ratingSummary(bookings, sitter.id) : null;
  const remoteListing = Boolean(isBackendConfigured && role === "owner" && sitter && sitter.id !== CURRENT_SITTER_ID);
  const canRequest = Boolean(sitter && hasBookableSitter(sitter) && (visitor || remoteListing));
  const organization = sitter?.providerClassification === "organization";
  const catalogServiceNames = new Set((publicCatalog?.services ?? []).map((service) => service.name.trim().toLowerCase()));
  const legacyServices = sitter?.services.filter((service) => !catalogServiceNames.has(service.name.trim().toLowerCase())) ?? [];
  const legacyBookingAction = catalogReady && !catalogError && legacyServices.length > 0;
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedCatalogServiceId, setSelectedCatalogServiceId] = useState<string>();
  const [showScrollCue, setShowScrollCue] = useState(true);
  const cueOffset = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const cueStyle = useAnimatedStyle(() => ({ transform: [{ translateY: cueOffset.get() }] }));
  const { retryLoad: retryAvailability } = useAvailability();
  const returnToResults = () => router.dismissTo("/sitters");
  const requestCatalogService = (serviceId: string) => {
    if (role === "owner") {
      router.push({ pathname: "/bookings/new/[id]", params: { id: sitter!.id, serviceId } });
    } else if (!user) {
      setSelectedCatalogServiceId(serviceId); setAuthOpen(true);
    } else if (role === null) {
      router.push({ pathname: "/choose-role", params: { bookingSitterId: sitter!.id,
        bookingServiceId: serviceId } });
    }
  };

  useEffect(() => {
    if (remoteListing) void retryAvailability();
  }, [remoteListing, retryAvailability]);

  useEffect(() => {
    if (!canRequest || !showScrollCue || reduceMotion) return;
    cueOffset.set(withRepeat(withSequence(withTiming(6, { duration: 700 }), withTiming(0, { duration: 700 })), -1));
    return () => cancelAnimation(cueOffset);
  }, [cueOffset, canRequest, showScrollCue, reduceMotion]);

  if (!sitter && !directoryReady) return <Screen><LoadingState label="Loading sitter details…" /></Screen>;
  if (!sitter && directoryError) return <Screen>
    <Text accessibilityRole="alert" style={styles.body}>{directoryError}</Text>
    <PrimaryButton label="Try again" onPress={() => { void retryDirectory(); }} />
  </Screen>;

  if (!sitter) {
    return (
      <Screen>
        <Text style={styles.title}>Profile unavailable</Text>
        <Text style={styles.body}>
          We couldn&apos;t find this sitter profile.
        </Text>
        <Pressable accessibilityRole="button" onPress={returnToResults}><Text style={styles.backText}>Return to sitters</Text></Pressable>
      </Screen>
    );
  }
  const links = providerExternalLinks(sitter);
  const legacyServicesSection = legacyServices.length > 0 || !publicCatalog ? <View style={styles.section}>
    <Text style={styles.sectionTitle}>{publicCatalog?.services.length
      ? "Other services" : organization ? "Pet care services" : "Services & rates"}</Text>
    {legacyServices.some((service) => isCareService(service) && servicePriceRange(service)) ?
      <Text style={styles.serviceDescription}>
        Rates vary based on pet size.
      </Text> : null}
    <View style={styles.serviceList}>
      {legacyServices.map((service) => (
        <View key={service.name} style={styles.serviceCard}>
          <View style={styles.serviceDetails}>
            <Text style={styles.serviceName}>{service.name}</Text>
            <Text style={styles.serviceDescription}>{service.description}</Text>
            {isCareService(service) && service.name !== "Overnight care" ? <Text style={styles.serviceDescription}>
              {serviceDurationMinutes(service)}-minute appointment
            </Text> : null}
          </View>
          {isCareService(service) ? <View>
            <Text style={styles.servicePrice}>
              {servicePriceRange(service)
                ? `${formatPeso(servicePriceRange(service)!.min)}–${formatPeso(servicePriceRange(service)!.max)}`
                : formatPeso(service.price)}
              <Text style={styles.serviceUnit}> /{service.unit}</Text>
            </Text>
          </View> : null}
        </View>
      ))}
    </View>
  </View> : null;

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onScroll={({ nativeEvent }) => {
          const remaining = nativeEvent.contentSize.height - nativeEvent.layoutMeasurement.height - nativeEvent.contentOffset.y;
          setShowScrollCue(remaining > 120);
        }}
        scrollEventThrottle={80}
      >
      <Pressable accessibilityRole="button" onPress={returnToResults} style={styles.backButton}>
        <Ionicons color={colors.text} name="arrow-back" size={19} />
        <Text style={styles.backText}>Find care</Text>
      </Pressable>

      <View style={styles.identityCard}>
        <ProfileImage uri={sitter.imageUri} fallbackSource={petNannyLogoFallback(sitter)} name={sitter.name}
          kind={sitter.providerClassification === "organization" ? "business" : "sitter"} size={80} />
        <ProviderIndicators sitter={sitter} />
        <Text style={styles.title}>{sitter.name}</Text>
        <SitterRating
          rating={rating}
          isReady={isBackendConfigured || ratingsReady}
          error={isBackendConfigured ? null : ratingsError}
          centered
          subject={sitter.providerClassification === "organization" ? "Provider rating" : "Sitter reliability"}
        />
        <View style={styles.locationRow}>
          <Ionicons color={colors.text} name="location-outline" size={16} />
          <Text style={styles.location}>{sitterLocation(sitter)}</Text>
        </View>
        <Text style={styles.identityNote}>
          {sitter.providerClassification === "organization"
            ? sitter.coverage || "Pet care services by this organization"
            : `${sitter.petTypes.join(" & ")} care · ${experienceLabel(sitter)} of experience`}
        </Text>
        {links.facebookUrl || links.websiteUrl ? <View style={styles.externalLinks}>
          {links.facebookUrl ? <Pressable accessibilityRole="link" accessibilityLabel={`Open ${sitter.name} Facebook page`}
            onPress={() => { void WebBrowser.openBrowserAsync(links.facebookUrl!); }} style={styles.externalLink}>
            <Ionicons name="logo-facebook" size={18} color={colors.primary} /><Text style={styles.externalText}>Facebook</Text>
          </Pressable> : null}
          {links.websiteUrl ? <Pressable accessibilityRole="link" accessibilityLabel={`Open ${sitter.name} website`}
            onPress={() => { void WebBrowser.openBrowserAsync(links.websiteUrl!); }} style={styles.externalLink}>
            <Ionicons name="globe-outline" size={18} color={colors.primary} /><Text style={styles.externalText}>Website</Text>
          </Pressable> : null}
        </View> : null}
      </View>

      {sitter.providerClassification === "independent" ? <View style={styles.factGrid}>
        <View style={styles.fact}>
          <Ionicons color={colors.primary} name="paw-outline" size={22} />
          <Text style={styles.factValue}>
            {sitter.maxPetsPlus ? "" : "Up to "}
            {capacityLabel(sitter)}
          </Text>
          <Text style={styles.factLabel}>
            at once{sitter.maxPetsPlus ? " · confirm exact limit" : ""}
          </Text>
        </View>
        {sitter.longStayNights > 0 && (
          <View style={styles.fact}>
            <Ionicons color={colors.primary} name="moon-outline" size={22} />
            <Text style={styles.factValue}>{sitter.longStayNights} nights</Text>
            <Text style={styles.factLabel}>longest stay</Text>
          </View>
        )}
        <View style={styles.fact}>
          <Ionicons
            color={colors.primary}
            name="chatbubble-ellipses-outline"
            size={22}
          />
          <Text style={styles.factValue}>
            {sitter.introAvailable ? "Meet first" : "Not offered"}
          </Text>
          <Text style={styles.factLabel}>introduction</Text>
        </View>
      </View> : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {sitter.providerClassification === "organization" ? `About ${sitter.name}` : `A little about ${sitter.name.split(" ")[0]}`}
        </Text>
        <View style={styles.copyCard}>
          <Text style={styles.body}>{sitter.experience}</Text>
        </View>
      </View>

      {sitter.coverage ? <View style={styles.section}>
        <Text style={styles.sectionTitle}>Service coverage</Text>
        <Text style={styles.body}>{sitter.coverage}</Text>
      </View> : null}

      {sitter.providerClassification === "organization" && sitter.petTypes?.length ? <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pets cared for</Text>
        <View style={styles.externalLinks}>
          {sitter.petTypes.map((petType) => <View key={petType} style={styles.externalLink}>
            <Text style={styles.externalText}>{petType}</Text>
          </View>)}
        </View>
      </View> : null}

      {sitter.providerClassification === "independent" && sitter.careApproach ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Their care approach</Text>
          <View style={styles.copyCard}>
            <Text style={styles.body}>{sitter.careApproach}</Text>
          </View>
        </View>
      ) : null}

      {!catalogReady ? <View style={styles.section}><LoadingState label="Loading services…" compact /></View>
        : catalogError ? <Text accessibilityRole="alert" style={styles.body}>{catalogError}</Text> : <>
          {publicCatalog && (publicCatalog.services.length > 0 || legacyServices.length === 0) ?
            <PublicProviderCatalog catalog={publicCatalog} onRequest={requestCatalogService} canRequest={canRequest} /> : null}
          {legacyServicesSection}
        </>}

      <SitterReviews providerId={publicProviderId} />

      {!hasBookableSitter(sitter) ? <View style={styles.section}>
        <Text style={styles.sectionTitle}>Request care from {sitter.name}</Text>
        <View style={styles.copyCard}><Text style={styles.body}>
          {organization ? "This provider has not completed bookable services yet." : "This provider has not completed bookable services and availability."}
        </Text></View>
      </View> : visitor ? <><View style={styles.section}>
        <Text style={styles.sectionTitle}>{organization ? "Schedule requests" : "Shared schedule"}</Text>
        {organization ? <View style={styles.previewNote}><Text style={styles.body}>Choose preferred dates and times when requesting care. The organization will confirm the schedule.</Text></View>
          : isBackendConfigured ? <AvailabilityCalendar sitterId={sitter.id} /> : null}
        <View style={styles.previewNote}><Text style={styles.body}>{user ? "Finish account setup to request care." : "Sign in when you are ready to request care."}</Text></View>
      </View>{legacyBookingAction ? <View style={styles.cta}>
        <PrimaryButton label={`Request ${sitter.name.split(" ")[0]}`} onPress={() => {
          setSelectedCatalogServiceId(undefined);
          if (user) router.push({ pathname: "/choose-role", params: { bookingSitterId: sitter.id } });
          else setAuthOpen(true);
        }} />
      </View> : null}</> : role !== "owner" ? <><View style={styles.section}>
        <Text style={styles.sectionTitle}>{organization ? "Schedule requests" : "Shared schedule"}</Text>
        {organization ? <View style={styles.previewNote}><Text style={styles.body}>Customer requested dates and times are preferences until the organization confirms them.</Text></View>
          : isBackendConfigured && sitter.id !== CURRENT_SITTER_ID ? <AvailabilityCalendar sitterId={sitter.id} /> : null}
        <View style={styles.previewNote}><Text style={styles.body}>{sitter.id === CURRENT_SITTER_ID ? "You cannot request your own listing." : "Care requests require a separate Pet Owner account."}</Text></View>
      </View></> : remoteListing ? <><View style={styles.section}>
        <Text style={styles.sectionTitle}>{organization ? "Schedule requests" : "Shared schedule"}</Text>
        {organization ? <View style={styles.previewNote}><Text style={styles.body}>Choose preferred dates and times when requesting care. The organization will confirm the schedule.</Text></View>
          : <AvailabilityCalendar sitterId={sitter.id} />}
      </View>{legacyBookingAction ? <View style={styles.cta}>
        <PrimaryButton label={`Request ${sitter.name.split(" ")[0]}`}
          onPress={() => router.push({ pathname: "/bookings/new/[id]", params: { id: sitter.id } })} />
      </View> : null}</> : <><View style={styles.section}>
        <Text style={styles.sectionTitle}>{organization ? "Schedule requests" : "Availability"}</Text>
        {organization ? <View style={styles.previewNote}><Text style={styles.body}>Choose preferred dates and times when requesting care. The organization will confirm the schedule.</Text></View>
          : <AvailabilityCalendar sitterId={sitter.id} />}
      </View>

      {isBackendConfigured ? <Text style={styles.identityNote}>You cannot request your own listing.</Text> : legacyBookingAction ? <View style={styles.cta}>
        <PrimaryButton
          label={`Request ${sitter.name.split(" ")[0]}`}
          onPress={() =>
            router.push({
              pathname: "/bookings/new/[id]",
              params: { id: sitter.id },
            })
          }
        />
      </View> : null}
      </>}
      </ScrollView>
      {canRequest && showScrollCue ? (
        <Animated.View pointerEvents="none" style={[styles.scrollCue, cueStyle]}>
          <Text style={styles.scrollCueText}>Scroll down to request care</Text>
          <Ionicons name="chevron-down" color={colors.primary} size={20} />
        </Animated.View>
      ) : null}
      <AuthPromptModal
        visible={authOpen}
        intent={{ bookingSitterId: sitter.id, bookingServiceId: selectedCatalogServiceId }}
        title="Continue to request care"
        detail="Sign in or create an account to request care from this sitter."
        onClose={() => { setAuthOpen(false); setSelectedCatalogServiceId(undefined); }}
        onAuthenticated={() => { setAuthOpen(false); router.replace({ pathname: "/choose-role", params: {
          bookingSitterId: sitter.id, ...(selectedCatalogServiceId ? { bookingServiceId: selectedCatalogServiceId } : {}) } }); }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, width: "100%", maxWidth: 980, alignSelf: "center",
    paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: layout.floatingNavClearance },
  externalLinks: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm },
  externalLink: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.xs,
    paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border },
  externalText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  scrollCue: {
    position: "absolute", bottom: layout.floatingNavClearance + spacing.lg, alignSelf: "center",
    alignItems: "center", minWidth: 190, paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface,
  },
  scrollCueText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
  previewNote: { padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.primarySoft },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  backText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  identityCard: {
    alignItems: "center",
    backgroundColor: colors.secondary,
    borderColor: colors.text,
    borderWidth: 1.5,
    borderRadius: radius.modal,
    padding: spacing.xxl,
    gap: spacing.sm,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 25,
    borderColor: colors.text,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  initials: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 26,
  },
  avatarPaw: { position: "absolute", right: 4, bottom: 3 },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 27,
    letterSpacing: -0.6,
  },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  location: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  identityNote: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    textAlign: "center",
  },
  factGrid: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xxl },
  fact: {
    flex: 1,
    minWidth: 0,
    minHeight: 104,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    borderRadius: radius.card,
    backgroundColor: colors.primarySoft,
    padding: spacing.sm,
  },
  factValue: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 13,
    textAlign: "center",
  },
  factLabel: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 11,
    textAlign: "center",
  },
  section: {
    marginTop: spacing.xxxl,
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
    lineHeight: 25,
  },
  body: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  copyCard: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
  },
  serviceList: { overflow: "hidden", borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.card, backgroundColor: colors.surface },
  serviceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    padding: spacing.lg,
  },
  serviceDetails: { flex: 1, gap: 4 },
  serviceName: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
  serviceDescription: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  servicePrice: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
  serviceUnit: {
    color: colors.textMuted,
    fontFamily: fontFamily.medium,
    fontSize: 11,
  },
  cta: { gap: spacing.md, marginTop: spacing.xxxl, paddingBottom: spacing.lg },
});
