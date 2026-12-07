import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { LoadingState } from "@/components/ui/LoadingState";
import { RatingBadge } from "@/components/ui/RatingBadge";
import { Screen } from "@/components/ui/Screen";
import { isValidEmail } from "@/features/profiles/email";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { useAuth } from "@/features/auth/AuthStore";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { BusinessImages, ShowcaseImage } from "./BusinessImages";
import { useBusinessDirectory } from "./BusinessDirectoryStore";
import { useBusinessReviews } from "./BusinessReviewsStore";
import { businessRatingSummary } from "./ratings";
import { businessReviewRestriction } from "./reviewEligibility";
import { categoryLabel, serviceCategory } from "./serviceCategories";
import { useBusinesses } from "./useBusinesses";

export function BusinessDetailsScreen({ businessId }: { businessId: string | undefined }) {
  const { user } = useAuth();
  const business = useBusinesses().find((item) => item.id === businessId);
  const { isReady: directoryReady, error: directoryError, retryLoad: retryDirectory } = useBusinessDirectory();
  const { reviews, isReady, error, retryLoad } = useBusinessReviews();
  const { role, accountId } = useRole();
  const { owner } = useProfiles();
  const returnToResults = () => router.dismissTo("/stores");
  if (!business && !directoryReady) return <Screen><LoadingState label="Loading business details…" /></Screen>;
  if (!business && directoryError) return <Screen>
    <Text accessibilityRole="alert" style={styles.error}>{directoryError}</Text>
    <PrimaryButton label="Try again" onPress={() => { void retryDirectory(); }} />
  </Screen>;
  if (!business) return <Screen>
    <Text style={styles.title}>Business unavailable</Text>
    <PrimaryButton label="Back to Stores" onPress={returnToResults} />
  </Screen>;
  const rating = businessRatingSummary(reviews, business.id);
  const businessReviews = reviews.filter((review) => review.businessId === business.id);
  const reviewRestriction = businessReviewRestriction(business, accountId, businessReviews);
  const gallery = business.imageUris.slice(1);

  return <Screen>
    <Pressable accessibilityRole="button" onPress={returnToResults} style={styles.back}>
      <Ionicons name="arrow-back" color={colors.primary} size={19} />
      <Text style={styles.backText}>Stores</Text>
    </Pressable>
    <View style={styles.hero}>
      <View style={styles.heroCover}>
        {business.imageUris[0]
          ? <ShowcaseImage uri={business.imageUris[0]} label={`${business.name} featured picture`} />
          : <View style={styles.coverFallback}>
              <Ionicons name="storefront-outline" color={colors.primary} size={42} />
              <Text style={styles.coverFallbackText}>Pet business</Text>
            </View>}
      </View>
      <View style={styles.identityCard}>
        <ProfileImage uri={business.logoUri} name={business.name} kind="business" size={78} />
        <View style={styles.identityCopy}>
          <Text style={styles.type}>PET BUSINESS</Text>
          <Text style={styles.title}>{business.name}</Text>
          <Text style={styles.serviceCount}>{business.services.length} {business.services.length === 1 ? "service" : "services"}</Text>
        </View>
      </View>
    </View>
    <View style={styles.locationCard}>
      <View style={styles.locationIcon}><Ionicons name="location-outline" color={colors.primary} size={19} /></View>
      <View style={styles.locationCopy}>
        <Text style={styles.metaLabel}>LOCATION</Text>
        <Text style={styles.locationText}>{business.address}</Text>
      </View>
    </View>
    {gallery.length ? <View style={styles.gallerySection}>
      <View style={styles.galleryHeading}>
        <Text style={styles.subheading}>Business photos</Text>
        <Text style={styles.photoCount}>{business.imageUris.length} photos</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
        {gallery.map((uri, index) => <View key={`${uri}-${index}`} style={styles.galleryImage}>
          <ShowcaseImage uri={uri} label={`${business.name} picture ${index + 2}`} />
        </View>)}
      </ScrollView>
    </View> : null}

    <View style={styles.section}>
      <SectionHeading icon="information-circle-outline" title="About" />
      <View style={styles.overviewCard}>
        <Text style={styles.body}>{business.description}</Text>
      </View>
    </View>
    <View style={styles.section}>
      <SectionHeading icon="paw-outline" title="Services" detail={`${business.services.length}`} />
      {business.services.map((service) => {
        const category = serviceCategory(service);
        const label = category ? categoryLabel(category) : null;
        return <View key={service.id} style={styles.service}>
          <View style={styles.serviceHeader}>
            <View style={styles.serviceTitleWrap}>
              <Text style={styles.serviceName}>{service.name}</Text>
              {service.name !== label && label ? <Text style={styles.serviceCategory}>{label}</Text> : null}
            </View>
            <Ionicons name="arrow-forward" size={17} color={colors.primary} />
          </View>
          <Text style={styles.body}>{service.description}</Text>
          {service.imageUris.length > 0 ? <>
            <Text style={styles.photoLabel}>Service photos</Text>
            <BusinessImages imageUris={service.imageUris} label={service.name} />
          </> : null}
        </View>;
      })}
    </View>
    <View style={styles.section}>
      <SectionHeading icon="star-outline" title="Ratings and reviews" detail={`${businessReviews.length}`} />
      {error ? <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{error}</Text><PrimaryButton label="Try again" onPress={() => { void retryLoad(); }} /></View>
        : !isReady ? <LoadingState label="Loading reviews…" compact />
          : <>
            <RatingBadge rating={rating} isReady={isReady} error={error} subject={`${business.name} rating`} emptyLabel="No reviews yet" />
            {businessReviews.map((review) => <View key={review.id} style={styles.review}>
              <View style={styles.reviewHeader}><Text style={styles.reviewer}>{review.reviewerName}</Text><Text style={styles.stars}>{"★".repeat(review.score)}{"☆".repeat(5 - review.score)} · {review.score}/5</Text></View>
              <Text style={styles.body}>{review.comment}</Text>
            </View>)}
            {role === null ? <PrimaryButton label={user ? "Finish account setup to review" : "Sign in to review"} onPress={() => router.push(user ? "/choose-role" : "/sign-in")} />
              : reviewRestriction === "own-business" ? <Text style={styles.note}>You cannot review your own business.</Text>
              : role !== "owner" ? <Text style={styles.note}>Reviews require a separate Pet Owner account.</Text>
              : reviewRestriction === "already-reviewed" ? <Text style={styles.note}>You have already reviewed this business.</Text>
                : !isValidEmail(owner?.email ?? "") ? <Pressable accessibilityRole="button" onPress={() => router.push("/settings")} style={styles.reviewLink}><Text style={styles.reviewLinkText}>Add your email in Settings to review</Text></Pressable>
                  : <PrimaryButton label="Rate and review" onPress={() => router.push({ pathname: "/stores/[id]/review", params: { id: business.id } })} />}
          </>}
    </View>
    <View style={{ height: layout.floatingNavClearance }} />
  </Screen>;
}

function SectionHeading({ icon, title, detail }: { icon: "information-circle-outline" | "paw-outline" | "star-outline"; title: string; detail?: string }) {
  return <View style={styles.sectionHeading}>
    <View style={styles.sectionIcon}><Ionicons name={icon} color={colors.primary} size={19} /></View>
    <Text style={styles.sectionTitle}>{title}</Text>
    {detail ? <Text style={styles.sectionDetail}>{detail}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  hero: { marginBottom: spacing.lg },
  heroCover: { width: "100%", height: 204, overflow: "hidden", borderRadius: radius.card, backgroundColor: colors.primarySoft },
  coverFallback: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.primarySoft },
  coverFallbackText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  identityCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: -28,
    marginHorizontal: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.card, backgroundColor: colors.surface },
  identityCopy: { flex: 1, minWidth: 0, gap: 3 },
  type: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 0.8 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 21 },
  serviceCount: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  locationCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md,
    borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  locationIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  locationCopy: { flex: 1, gap: 2 },
  metaLabel: { color: colors.textMuted, fontFamily: fontFamily.extrabold, fontSize: 9, letterSpacing: 0.8 },
  locationText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  gallerySection: { gap: spacing.sm, marginTop: spacing.xl },
  galleryHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  subheading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  photoCount: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  gallery: { gap: spacing.sm, paddingRight: spacing.xs },
  galleryImage: { width: 220, height: 136, overflow: "hidden", borderRadius: radius.input, backgroundColor: colors.surfaceMuted },
  section: { gap: spacing.md, marginTop: spacing.xxl },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  sectionIcon: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  sectionTitle: { flex: 1, color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 19 },
  sectionDetail: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  overviewCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.lg },
  service: { gap: spacing.sm, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  serviceName: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  serviceHeader: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  serviceTitleWrap: { flex: 1, gap: spacing.xs },
  serviceCategory: { alignSelf: "flex-start", color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  photoLabel: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
  note: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  review: { gap: spacing.sm, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  reviewHeader: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: spacing.sm },
  reviewer: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  stars: { color: colors.warning, fontFamily: fontFamily.bold, fontSize: 13 },
  errorBox: { gap: spacing.sm },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
  reviewLink: { minHeight: 44, justifyContent: "center" },
  reviewLinkText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
});
