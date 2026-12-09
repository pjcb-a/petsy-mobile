import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useBookings } from "@/features/bookings/BookingStore";
import { ratingSummary } from "@/features/bookings/ratings";
import {
  capacityLabel,
  experienceLabel,
  formatPeso,
  type Sitter,
} from "./model";
import { SitterRating, sitterRatingLabel } from "./SitterRating";
import { isBackendConfigured } from "@/lib/backendConfig";
import { sitterLocation } from "./useSitters";
import { useSitterDirectory } from "./SitterDirectoryStore";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { ProviderIndicators, providerClassificationLabel } from "./ProviderIndicators";
import { advertisedPriceText } from "@/features/sitterWorkspace/catalogTypes";
import { petNannyLogoFallback } from "./petNannyBranding";

export const SitterCard = memo(function SitterCard({
  sitter,
}: {
  sitter: Sitter;
}) {
  const {
    bookings,
    isReady: ratingsReady,
    error: ratingsError,
  } = useBookings();
  const rating = ratingSummary(bookings, sitter.id);
  const { ratings } = useSitterDirectory();
  const ratingProps = { rating: isBackendConfigured ? ratings[sitter.id] ?? null : rating, isReady: isBackendConfigured || ratingsReady,
    error: isBackendConfigured ? null : ratingsError,
    subject: sitter.providerClassification === "organization" ? "Provider rating" : "Sitter reliability" };
  const startingService = sitter.providerClassification === "independent" && sitter.services[0] ? sitter.services.reduce((lowest, service) =>
    service.price < lowest.price ? service : lowest,
  ) : null;

  return (
    <MotionPressable
      accessibilityLabel={`${sitter.name}, ${providerClassificationLabel(sitter.providerClassification)}, ${sitter.verificationStatus === "verified" ? "verified, " : ""}${sitter.partnershipStatus === "active_partner" ? "Official Petsy Partner, " : ""}${sitterRatingLabel(ratingProps)}. View profile`}
      accessibilityRole="button"
      onPress={() =>
        router.navigate({
          pathname: "/sitters/[id]",
          params: { id: sitter.id },
        })
      }
      style={[styles.card, sitter.partnershipStatus === "active_partner" && styles.partnerCard]}
    >
      {sitter.partnershipStatus === "active_partner"
        ? <Text style={styles.partnerEyebrow}>FEATURED PETSY PARTNER</Text> : null}
      <View style={styles.topRow}>
        <ProfileImage uri={sitter.imageUri} fallbackSource={petNannyLogoFallback(sitter)} name={sitter.name}
          kind={sitter.providerClassification === "organization" ? "business" : "sitter"} size={54} />
        <View style={styles.identity}>
          <ProviderIndicators sitter={sitter} />
          <Text numberOfLines={1} style={styles.name}>
            {sitter.name}
          </Text>
          <SitterRating {...ratingProps} />
          <View style={styles.locationRow}>
            <Ionicons
              color={colors.textMuted}
              name="location-outline"
              size={14}
            />
            <Text numberOfLines={1} style={styles.location}>
              {sitterLocation(sitter)}
            </Text>
          </View>
        </View>
        <Ionicons color={colors.primary} name="arrow-forward" size={19} />
      </View>

      <Text numberOfLines={3} style={styles.experience}>
        {sitter.experience}
      </Text>

      {sitter.careTypes.length ? <View style={styles.tags}>{sitter.careTypes.map((care) =>
        <View key={care} style={[styles.tag, styles.careTag]}>
          <Text numberOfLines={1} ellipsizeMode="tail" style={styles.careTagText}>{care}</Text>
        </View>)}
      </View> : null}
      {sitter.providerClassification === "independent" ? <View style={styles.tags}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>
            {sitter.maxPetsPlus ? "" : "Up to "}
            {capacityLabel(sitter)}
          </Text>
        </View>
        {sitter.longStayNights > 0 && (
          <View style={styles.tag}>
            <Text style={styles.tagText}>
              Up to {sitter.longStayNights} nights
            </Text>
          </View>
        )}
        {sitter.introAvailable && (
          <View style={styles.tag}>
            <Text style={styles.tagText}>Meet first</Text>
          </View>
        )}
      </View> : null}

      <View style={styles.footer}>
        <Text numberOfLines={1} style={styles.services}>
          {sitter.providerClassification === "organization"
            ? sitter.coverage || sitter.careTypes.join(" · ") || "Pet care services"
            : `${sitter.petTypes.join(" · ")} · ${experienceLabel(sitter)} caring`}
        </Text>
        {isBackendConfigured ? sitter.advertisedRate?.price ? <View style={styles.priceBlock}>
          <Text style={styles.from}>ADVERTISED RATE</Text>
          <Text style={styles.price}>{advertisedPriceText(sitter.advertisedRate.price)}
            {sitter.advertisedRate.basis ? <Text style={styles.unit}> /{sitter.advertisedRate.basis.join(" + ")}</Text> : null}
          </Text>
        </View> : null : startingService ? <View style={styles.priceBlock}>
          <Text style={styles.from}>FROM</Text>
          <Text style={styles.price}>
            {formatPeso(startingService.price)}
            <Text style={styles.unit}> /{startingService.unit}</Text>
          </Text>
        </View> : null}
      </View>
    </MotionPressable>
  );
});

const styles = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  partnerCard: { borderColor: colors.primary },
  partnerEyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 0.7 },
  topRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: colors.text,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 17,
  },
  paw: { position: "absolute", right: 3, bottom: 2 },
  identity: { flex: 1, minWidth: 0, gap: 4 },
  type: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  name: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  location: {
    flex: 1,
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  experience: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  careTag: { maxWidth: "100%" },
  careTagText: { maxWidth: "100%", color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11 },
  tagText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11 },
  footer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  services: {
    flex: 1,
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
  },
  priceBlock: { alignItems: "flex-end", gap: 1 },
  from: {
    color: colors.textMuted,
    fontFamily: fontFamily.extrabold,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  price: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  unit: {
    color: colors.textMuted,
    fontFamily: fontFamily.medium,
    fontSize: 11,
  },
});
