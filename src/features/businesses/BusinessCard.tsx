import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { RatingBadge } from "@/components/ui/RatingBadge";
import { useBusinessReviews } from "@/features/businesses/BusinessReviewsStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { ShowcaseImage } from "./BusinessImages";
import { CertificationBadge } from "./CertificationBadge";
import type { BusinessProfile } from "./model";
import { businessRatingSummary } from "./ratings";
import { categoryLabel, serviceCategory } from "./serviceCategories";

export const BusinessCard = memo(function BusinessCard({
  business,
}: {
  business: BusinessProfile;
}) {
  const { reviews, isReady, error } = useBusinessReviews();
  const rating = businessRatingSummary(reviews, business.id);
  const categories = [
    ...new Set(
      business.services.flatMap((service) => {
        const category = serviceCategory(service);
        return category ? [categoryLabel(category)] : [];
      }),
    ),
  ];
  const savedNames = business.services
    .filter((service) => {
      const category = serviceCategory(service);
      return !category || service.name !== categoryLabel(category);
    })
    .map((service) => service.name);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${business.name}, pet business in ${business.address}. View details`}
      onPress={() =>
        router.navigate({
          pathname: "/stores/[id]",
          params: { id: business.id },
        })
      }
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {business.imageUris[0] ? (
        <View style={styles.cover}>
          <ShowcaseImage
            key={business.imageUris[0]}
            uri={business.imageUris[0]}
            label={`${business.name} picture`}
          />
        </View>
      ) : null}
      <View style={styles.topRow}>
        <View style={styles.copy}>
          <Text style={styles.type}>
            PET BUSINESS{business.id.startsWith("seed-") ? " · SAMPLE" : ""}
          </Text>
          <Text style={styles.name}>{business.name}</Text>
          <View style={styles.location}>
            <Ionicons
              name="location-outline"
              size={14}
              color={colors.textMuted}
            />
            <Text numberOfLines={2} style={styles.locationText}>
              {business.address}
            </Text>
          </View>
        </View>
        <Ionicons name="arrow-forward" size={19} color={colors.primary} />
      </View>
      <Text numberOfLines={2} style={styles.summary}>
        {categories.length ? categories.join(" · ") : "Categories not set"}
      </Text>
      {savedNames.length ? (
        <Text numberOfLines={2} style={styles.summary}>
          Services: {savedNames.join(" · ")}
        </Text>
      ) : null}
      <View style={styles.badges}>
        <CertificationBadge />
        <RatingBadge
          rating={rating}
          isReady={isReady}
          error={error}
          subject={`${business.name} rating`}
          emptyLabel="No reviews yet"
        />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    width: "100%",
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  cover: { width: "100%", height: 150 },
  pressed: { opacity: 0.75 },
  topRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  type: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  name: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  location: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  locationText: {
    flex: 1,
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  summary: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
