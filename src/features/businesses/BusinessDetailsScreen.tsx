import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { LoadingState } from "@/components/ui/LoadingState";
import { RatingBadge } from "@/components/ui/RatingBadge";
import { Screen } from "@/components/ui/Screen";
import { isValidEmail } from "@/features/profiles/email";
import { hasCompleteOwnerProfile, useProfiles } from "@/features/profiles/ProfileStore";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { useAuth } from "@/features/auth/AuthStore";
import { AuthPromptModal } from "@/features/auth/AuthPromptModal";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { BusinessImages } from "./BusinessImages";
import { useBusinessDirectory } from "./BusinessDirectoryStore";
import { useBusinessReviews } from "./BusinessReviewsStore";
import { businessRatingSummary } from "./ratings";
import { businessReviewRestriction } from "./reviewEligibility";
import { categoryLabel, serviceCategory } from "./serviceCategories";
import { useBusinesses } from "./useBusinesses";

export function BusinessDetailsScreen({ businessId }: { businessId: string | undefined }) {
  const { user } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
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

  function startInquiry() {
    if (!business) return;
    if (!user) { setAuthOpen(true); return; }
    const params = { inquiryBusinessId: business.id };
    if (!role) router.push({ pathname: "/choose-role", params });
    else if (role !== "owner") router.push({ pathname: "/settings", params });
    else if (!hasCompleteOwnerProfile(owner)) router.push({ pathname: "/setup-profile", params });
    else router.push({ pathname: "/stores/[id]/inquire", params: { id: business.id } });
  }

  return <Screen>
    <Pressable accessibilityRole="button" onPress={returnToResults} style={styles.back}>
      <Ionicons name="arrow-back" color={colors.primary} size={19} />
      <Text style={styles.backText}>Stores</Text>
    </Pressable>
    <Text style={styles.type}>PET BUSINESS</Text>
    <ProfileImage uri={business.logoUri} name={business.name} kind="business" size={88} />
    <Text style={styles.title}>{business.name}</Text>
    <View style={styles.location}><Ionicons name="location-outline" color={colors.primary} size={19} /><Text style={styles.locationText}>{business.address}</Text></View>
    <BusinessImages imageUris={business.imageUris} label={business.name} />

    <View style={styles.section}>
      <Text style={styles.sectionTitle}>About this business</Text>
      <View style={styles.descriptionCard}>
        <Text style={styles.body}>{business.description}</Text>
      </View>
    </View>
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Services offered</Text>
      {business.services.map((service) => {
        const category = serviceCategory(service);
        const label = category ? categoryLabel(category) : null;
        return <View key={service.id} style={styles.service}>
          <Text style={styles.serviceName}>{service.name}</Text>
          {service.name !== label ? <Text style={styles.serviceCategory}>{label ? `Category: ${label}` : "Category not set"}</Text> : null}
          <Text style={styles.body}>{service.description}</Text>
          {service.imageUris.length > 0 ? <BusinessImages imageUris={service.imageUris} label={service.name} /> : null}
        </View>;
      })}
    </View>
    <View style={styles.section}>
      {business.ownerAccountId === accountId
        ? <Text style={styles.note}>You cannot inquire with your own business.</Text>
        : <><PrimaryButton label="Ask about a service" onPress={startInquiry} /><Text style={styles.note}>Send a private inquiry. The business can reply using your profile email. This is not a booking or payment.</Text></>}
    </View>
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Ratings and reviews</Text>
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
              : role !== "owner" ? <View><Text style={styles.note}>Open your pet owner workspace to leave a review.</Text><Pressable accessibilityRole="button" onPress={() => router.push("/settings")} style={styles.reviewLink}><Text style={styles.reviewLinkText}>Open workspace options</Text></Pressable></View>
              : reviewRestriction === "already-reviewed" ? <Text style={styles.note}>You have already reviewed this business.</Text>
                : !isValidEmail(owner?.email ?? "") ? <Pressable accessibilityRole="button" onPress={() => router.push("/settings")} style={styles.reviewLink}><Text style={styles.reviewLinkText}>Add your email in Settings to review</Text></Pressable>
                  : <PrimaryButton label="Rate and review" onPress={() => router.push({ pathname: "/stores/[id]/review", params: { id: business.id } })} />}
          </>}
    </View>
    <View style={{ height: layout.floatingNavClearance }} />
    <AuthPromptModal
      visible={authOpen}
      intent={{ inquiryBusinessId: business.id }}
      title="Continue your inquiry"
      detail="Sign in or create an account to ask this business about its services."
      onClose={() => setAuthOpen(false)}
      onAuthenticated={() => { setAuthOpen(false); router.replace({ pathname: "/choose-role", params: { inquiryBusinessId: business.id } }); }}
    />
  </Screen>;
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.xl },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  type: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28, marginTop: spacing.sm },
  location: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginVertical: spacing.md },
  locationText: { flex: 1, color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  section: { gap: spacing.md, marginTop: spacing.xxxl },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 20 },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  descriptionCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.lg },
  service: { gap: spacing.sm, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  serviceName: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  serviceCategory: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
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
