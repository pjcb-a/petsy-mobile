import Ionicons from "@expo/vector-icons/Ionicons";
import { Link, router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { AuthForm } from "@/features/auth/AuthForm";
import { AvailabilityCalendar } from "@/features/availability/AvailabilityCalendar";
import { useAvailability } from "@/features/availability/AvailabilityStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";
import { isBackendConfigured, isBackendRequested } from "@/lib/backendConfig";
import { useRole } from "@/features/roles/RoleStore";

import { useBookings } from "@/features/bookings/BookingStore";
import { ratingSummary } from "@/features/bookings/ratings";
import { capacityLabel, experienceLabel, formatPeso } from "./model";
import { SitterRating } from "./SitterRating";
import { CURRENT_SITTER_ID } from "./localSitter";
import { useSitterDirectory } from "./SitterDirectoryStore";
import { sitterLocation, useSitters } from "./useSitters";

export function SitterProfileScreen({
  sitterId,
}: {
  sitterId: string | undefined;
}) {
  const sitter = useSitters().find((item) => item.id === sitterId);
  const { role } = useRole();
  const visitor = role === null;
  const { isReady: directoryReady, error: directoryError, retryLoad: retryDirectory, ratings } = useSitterDirectory();
  const {
    bookings,
    isReady: ratingsReady,
    error: ratingsError,
  } = useBookings();
  const rating = sitter ? isBackendConfigured ? ratings[sitter.id] ?? null : ratingSummary(bookings, sitter.id) : null;
  const remoteListing = Boolean(isBackendConfigured && role === "owner" && sitter && sitter.id !== CURRENT_SITTER_ID);
  const canRequest = Boolean(sitter) && (role !== "owner" || remoteListing || !isBackendConfigured);
  const [authOpen, setAuthOpen] = useState(false);
  const [showScrollCue, setShowScrollCue] = useState(true);
  const [cueOffset] = useState(() => new Animated.Value(0));
  const { retryLoad: retryAvailability } = useAvailability();

  useEffect(() => {
    if (remoteListing) void retryAvailability();
  }, [remoteListing, retryAvailability]);

  useEffect(() => {
    if (!canRequest || !showScrollCue) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(cueOffset, { toValue: 6, duration: 700, useNativeDriver: Platform.OS !== "web", isInteraction: false }),
      Animated.timing(cueOffset, { toValue: 0, duration: 700, useNativeDriver: Platform.OS !== "web", isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [cueOffset, canRequest, showScrollCue]);

  if (!sitter && !directoryReady) return <Screen><ActivityIndicator color={colors.primary} /></Screen>;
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
        <Link href="/sitters" style={styles.backText}>
          Return to sitters
        </Link>
      </Screen>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onScroll={({ nativeEvent }) => {
          const remaining = nativeEvent.contentSize.height - nativeEvent.layoutMeasurement.height - nativeEvent.contentOffset.y;
          setShowScrollCue(remaining > 120);
        }}
        scrollEventThrottle={80}
      >
      <Link href="/sitters" asChild>
        <Pressable accessibilityRole="button" style={styles.backButton}>
          <Ionicons color={colors.text} name="arrow-back" size={19} />
          <Text style={styles.backText}>Find care</Text>
        </Pressable>
      </Link>

      <View style={styles.identityCard}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{sitter.initials}</Text>
          <Ionicons
            color={colors.text}
            name="paw"
            size={17}
            style={styles.avatarPaw}
          />
        </View>
        <Text style={styles.title}>{sitter.name}</Text>
        <SitterRating
          rating={rating}
          isReady={isBackendConfigured || ratingsReady}
          error={isBackendConfigured ? null : ratingsError}
          centered
        />
        <View style={styles.locationRow}>
          <Ionicons color={colors.text} name="location-outline" size={16} />
          <Text style={styles.location}>{sitterLocation(sitter)}</Text>
        </View>
        <Text style={styles.identityNote}>
          {sitter.petTypes.join(" & ")} care · {experienceLabel(sitter)} of
          experience
        </Text>
      </View>

      <View style={styles.factGrid}>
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
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          A little about {sitter.name.split(" ")[0]}
        </Text>
        <View style={styles.copyCard}>
          <Text style={styles.body}>{sitter.experience}</Text>
        </View>
      </View>

      {sitter.careApproach ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Their care approach</Text>
          <View style={styles.copyCard}>
            <Text style={styles.body}>{sitter.careApproach}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Services & rates</Text>
        <View style={styles.serviceList}>
          {sitter.services.map((service) => (
            <View key={service.name} style={styles.serviceCard}>
              <View style={styles.serviceDetails}>
                <Text style={styles.serviceName}>{service.name}</Text>
                <Text style={styles.serviceDescription}>
                  {service.description}
                </Text>
              </View>
              <Text style={styles.servicePrice}>
                {formatPeso(service.price)}
                <Text style={styles.serviceUnit}> /{service.unit}</Text>
              </Text>
            </View>
          ))}
        </View>
      </View>

      {visitor ? <><View style={styles.section}>
        <Text style={styles.sectionTitle}>Availability</Text>
        <View style={styles.previewNote}><Text style={styles.body}>This is a sample profile. Sign in to see current sitters and their calendars.</Text></View>
      </View><View style={styles.cta}>
        <PrimaryButton label={`Request ${sitter.name.split(" ")[0]}`} onPress={() => setAuthOpen(true)} />
      </View></> : role !== "owner" ? <><View style={styles.section}>
        <Text style={styles.sectionTitle}>Availability</Text>
        <View style={styles.previewNote}><Text style={styles.body}>Choose the pet owner role to view availability and request care.</Text></View>
      </View><View style={styles.cta}>
        <PrimaryButton label="Choose pet owner role" onPress={() => router.push("/choose-role")} />
      </View></> : remoteListing ? <><View style={styles.section}>
        <Text style={styles.sectionTitle}>Shared schedule</Text>
        <AvailabilityCalendar sitterId={sitter.id} />
      </View><View style={styles.cta}>
        <PrimaryButton label={`Request ${sitter.name.split(" ")[0]}`}
          onPress={() => router.push({ pathname: "/bookings/new/[id]", params: { id: sitter.id } })} />
      </View></> : <><View style={styles.section}>
        <Text style={styles.sectionTitle}>Availability</Text>
        <AvailabilityCalendar sitterId={sitter.id} />
      </View>

      {isBackendConfigured ? <Text style={styles.identityNote}>You cannot request your own listing.</Text> : <View style={styles.cta}>
        <PrimaryButton
          label={`Request ${sitter.name.split(" ")[0]}`}
          onPress={() =>
            router.push({
              pathname: "/bookings/new/[id]",
              params: { id: sitter.id },
            })
          }
        />
      </View>}
      </>}
      </ScrollView>
      {canRequest && showScrollCue ? (
        <Animated.View pointerEvents="none" style={[styles.scrollCue, { transform: [{ translateY: cueOffset }] }]}>
          <Text style={styles.scrollCueText}>Scroll down to request care</Text>
          <Ionicons name="chevron-down" color={colors.primary} size={20} />
        </Animated.View>
      ) : null}
      <Modal visible={authOpen} transparent animationType="fade" onRequestClose={() => setAuthOpen(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable accessibilityLabel="Close sign in" accessibilityRole="button" onPress={() => setAuthOpen(false)} style={StyleSheet.absoluteFill} />
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}><Text style={styles.modalTitle}>Continue to request care</Text><Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={() => setAuthOpen(false)} style={styles.modalClose}><Ionicons name="close" size={23} color={colors.text} /></Pressable></View>
              <Text style={styles.body}>{isBackendRequested
                ? "Sign in or create an account, then choose your role. You’ll see current sitter listings after joining."
                : "Choose a sign-in or join path, then choose your role. This preview uses a demo account."}</Text>
              <AuthForm onAuthenticated={() => { setAuthOpen(false); router.replace({ pathname: "/choose-role", params: { returnTo: "/sitters" } }); }} />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.xxxl },
  scrollCue: {
    position: "absolute", bottom: spacing.lg, alignSelf: "center",
    alignItems: "center", minWidth: 190, paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface,
  },
  scrollCueText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
  previewNote: { padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.primarySoft },
  modalBackdrop: { flex: 1, justifyContent: "center", backgroundColor: "rgba(20, 28, 28, 0.55)" },
  modalScroll: { flexGrow: 1, justifyContent: "center", padding: spacing.lg },
  modalCard: { width: "100%", maxWidth: 480, alignSelf: "center", padding: spacing.xl, gap: spacing.lg, borderRadius: radius.modal, backgroundColor: colors.surface },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  modalTitle: { flex: 1, color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 21 },
  modalClose: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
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
  serviceList: { gap: spacing.sm },
  serviceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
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
