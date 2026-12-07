import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { RatingBadge } from "@/components/ui/RatingBadge";
import { useBusinessReviews } from "@/features/businesses/BusinessReviewsStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { ShowcaseImage } from "./BusinessImages";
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
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={`${business.name}, pet business in ${business.address}. View details`}
      onPress={() =>
        router.navigate({
          pathname: "/stores/[id]",
          params: { id: business.id },
        })
      }
      pressedScale={0.99}
      style={styles.card}
    >
      {business.imageUris[0] ? (
        <View style={styles.cover}>
          <ShowcaseImage
            key={business.imageUris[0]}
            uri={business.imageUris[0]}
            label={`${business.name} picture`}
          />
        </View>
      ) : <View style={styles.coverFallback}>
        <Ionicons name="storefront-outline" size={34} color={colors.primary} />
      </View>}
      <View style={styles.cardBody}>
        <View style={styles.topRow}>
          <ProfileImage uri={business.logoUri} name={business.name} kind="business" size={64} />
          <View style={styles.copy}>
            <Text style={styles.type}>PET BUSINESS</Text>
            <Text numberOfLines={2} style={styles.name}>{business.name}</Text>
            <View style={styles.location}>
              <Ionicons name="location-outline" size={14} color={colors.textMuted} />
              <Text numberOfLines={2} style={styles.locationText}>{business.address}</Text>
            </View>
          </View>
          <View style={styles.openIcon}><Ionicons name="arrow-forward" size={17} color={colors.primary} /></View>
        </View>
        {categories.length ? <View style={styles.categories}>
          {categories.slice(0, 2).map((category) => <Text key={category} numberOfLines={1} style={styles.category}>{category}</Text>)}
          {categories.length > 2 ? <Text style={styles.moreCategories}>+{categories.length - 2}</Text> : null}
        </View> : <Text style={styles.summary}>Pet services</Text>}
        <View style={styles.footer}>
          <RatingBadge rating={rating} isReady={isReady} error={error}
            subject={`${business.name} rating`} emptyLabel="No reviews yet" />
          <View style={styles.serviceCount}>
            <Text style={styles.serviceCountText}>{business.services.length} {business.services.length === 1 ? "service" : "services"}</Text>
            <Text style={styles.viewText}>View profile</Text>
          </View>
        </View>
        {savedNames.length ? <Text numberOfLines={1} style={styles.savedNames}>{savedNames.join(" · ")}</Text> : null}
      </View>
    </MotionPressable>
  );
});

const styles = StyleSheet.create({
  card: {
    width: "100%",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  cover: { width: "100%", height: 156, backgroundColor: colors.surfaceMuted },
  coverFallback: { width: "100%", height: 156, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  cardBody: { gap: spacing.md, padding: spacing.lg },
  topRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  type: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  name: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  openIcon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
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
  categories: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs },
  category: { maxWidth: "80%", overflow: "hidden", color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  moreCategories: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 11 },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.sm },
  serviceCount: { alignItems: "flex-end", gap: 2 },
  serviceCountText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 11 },
  viewText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
  savedNames: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 11 },
});
