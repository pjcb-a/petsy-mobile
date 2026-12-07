import Ionicons from "@expo/vector-icons/Ionicons";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { LoadingState } from "@/components/ui/LoadingState";
import { useBookings } from "@/features/bookings/BookingStore";
import { ratingSummary } from "@/features/bookings/ratings";
import { SitterRating } from "@/features/sitters/SitterRating";
import { useSitters } from "@/features/sitters/useSitters";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { colors, fontFamily, fontSize, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";
import { CURRENT_SITTER_ID } from "@/features/sitters/localSitter";
import { useSitterDirectory } from "@/features/sitters/SitterDirectoryStore";
import { usePublicProviderCatalog } from "@/features/sitters/PublicProviderCatalog";
import { hasBookableSitter } from "@/features/sitters/model";

import { BookingForm } from "./BookingForm";

export function BookingFormScreen({
  sitterId,
  catalogServiceId,
}: {
  sitterId: string | undefined;
  catalogServiceId?: string;
}) {
  const sitter = useSitters().find((item) => item.id === sitterId);
  const { catalog, ready: catalogReady } = usePublicProviderCatalog(sitterId ?? "");
  const catalogService = catalog?.services.find((service) => service.id === catalogServiceId && service.bookingAvailable);
  const { owner } = useProfiles();
  const {
    bookings,
    isReady: ratingsReady,
    error: ratingsError,
  } = useBookings();
  const { ratings, isReady: directoryReady, error: directoryError, retryLoad: retryDirectory } = useSitterDirectory();

  if (!sitter && !directoryReady) return <Screen><LoadingState label="Loading sitter details…" /></Screen>;
  if (!sitter && directoryError) return <Screen>
    <Text accessibilityRole="alert" style={styles.subtitle}>{directoryError}</Text>
    <Pressable accessibilityRole="button" onPress={() => { void retryDirectory(); }}><Text style={styles.link}>Try again</Text></Pressable>
  </Screen>;
  if (!sitter) {
    return (
      <Screen>
        <Text style={styles.title}>Sitter unavailable</Text>
        <Text style={styles.subtitle}>
          We could not find this sitter profile.
        </Text>
        <Pressable accessibilityRole="button" onPress={() => router.dismissTo("/sitters")} style={styles.backButton}><Text style={styles.link}>Find a sitter</Text></Pressable>
      </Screen>
    );
  }

  if (isBackendConfigured && sitter.id === CURRENT_SITTER_ID) return <Screen>
    <Text style={styles.title}>This is your listing</Text>
    <Text style={styles.subtitle}>You cannot request care from your own sitter listing.</Text>
    <Pressable accessibilityRole="button" onPress={() => router.dismissTo("/sitters")} style={styles.backButton}><Text style={styles.link}>Find sitters</Text></Pressable>
  </Screen>;

  if (!hasBookableSitter(sitter)) return <Screen>
    <Text style={styles.title}>Booking details unavailable</Text>
    <Text style={styles.subtitle}>{sitter.providerClassification === "organization"
      ? "This provider has not completed bookable services yet."
      : "This provider has not completed bookable services and availability."}</Text>
    <Pressable accessibilityRole="button" onPress={() => router.dismissTo({ pathname: "/sitters/[id]", params: { id: sitter.id } })}
      style={styles.backButton}><Text style={styles.link}>Back to provider profile</Text></Pressable>
  </Screen>;
  const bookingSitter = sitter.providerClassification === "organization"
    ? { ...sitter, ...sitter.bookingDetails } : sitter;

  if (isBackendConfigured && !catalogReady) return <Screen><LoadingState label="Checking current services…" /></Screen>;
  if (catalogServiceId && (!catalogService || !sitter.services.some((service) => service.name === catalogService.name)))
    return <Screen><Text accessibilityRole="alert" style={styles.subtitle}>
      This service is no longer available for booking. Return to the provider profile and choose again.
    </Text><Pressable accessibilityRole="button" onPress={() => router.dismissTo({ pathname: "/sitters/[id]", params: { id: sitter.id } })}>
      <Text style={styles.link}>Back to provider profile</Text></Pressable></Screen>;

  const returnToSitter = () => router.dismissTo({ pathname: "/sitters/[id]", params: { id: sitter.id } });

  if (!owner?.pets.length) return <Screen>
    <Text style={styles.title}>Add a pet to request care</Text>
    <Text style={styles.subtitle}>Your account is ready. Add a pet profile so {sitter.name} knows who needs care.</Text>
    <View style={styles.addPetAction}>
      <PrimaryButton label="Add a pet" onPress={() => router.push({ pathname: "/setup-profile", params: {
        section: "add-pet", bookingSitterId: sitter.id,
        ...(catalogServiceId ? { bookingServiceId: catalogServiceId } : {}) } })} />
    </View>
    <Pressable accessibilityRole="button" onPress={returnToSitter} style={styles.backButton}><Text style={styles.link}>Back to sitter profile</Text></Pressable>
  </Screen>;

  return (
    <Screen>
      <Pressable
        accessibilityLabel={`Back to ${sitter.name}'s profile`}
        accessibilityRole="button"
        onPress={returnToSitter}
        style={styles.backButton}
      >
        <Ionicons name="arrow-back" size={20} color={colors.primary} />
        <Text style={styles.backText}>Sitter profile</Text>
      </Pressable>

      <Text style={styles.eyebrow}>BOOK A PET SITTER</Text>
      <Text style={styles.title}>Request care for your pets</Text>
      <Text style={styles.subtitle}>
        Review your profile and pets, then choose the care dates you have in
        mind.
      </Text>

      <View style={styles.sitterCard}>
        <ProfileImage uri={sitter.imageUri} name={sitter.name} kind="sitter" size={44} />
        <View style={styles.sitterCopy}>
          <Text style={styles.sitterLabel}>Planning with</Text>
          <Text style={styles.sitterName}>{sitter.name}</Text>
          <SitterRating
            rating={isBackendConfigured ? ratings[sitter.id] ?? null : ratingSummary(bookings, sitter.id)}
            isReady={isBackendConfigured ? directoryReady : ratingsReady}
            error={isBackendConfigured ? null : ratingsError}
          />
        </View>
        <Ionicons name="paw-outline" size={22} color={colors.primary} />
      </View>

      <BookingForm key={sitter.id} sitter={bookingSitter} initialServiceName={catalogService?.name}
        catalogService={catalogService} catalogAddOns={catalog?.addOns ?? []}
        catalogSizePolicies={catalog?.sizePolicies ?? []}
        catalogManagedNames={catalog?.services.map((service) => service.name) ?? []}
        catalogServiceId={catalogServiceId} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  backText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.xs,
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.title,
    lineHeight: 34,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
    lineHeight: 24,
    marginTop: spacing.sm,
  },
  link: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    marginTop: spacing.lg,
  },
  addPetAction: { marginTop: spacing.xl },
  sitterCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginTop: spacing.xl,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.sm,
  },
  sitterCopy: { flex: 1, gap: spacing.xs },
  sitterLabel: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
  },
  sitterName: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.body,
  },
});
