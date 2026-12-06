import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { RatingBadge } from "@/components/ui/RatingBadge";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { useNotifications } from "@/features/notifications/NotificationStore";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { BusinessImages } from "./BusinessImages";
import { useBusinessReviews } from "./BusinessReviewsStore";
import { businessRatingSummary } from "./ratings";
import { categoryLabel, serviceCategory } from "./serviceCategories";

export function BusinessHomeScreen() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { business } = useProfiles();
  const { reviews, isReady, error, retryLoad } = useBusinessReviews();
  const { providerPublicEligible } = useRole();
  const { pendingBusinessCount, isReady: notificationsReady, error: notificationsError } = useNotifications();
  if (!business) return null;
  const reviewCount = reviews.filter((review) => review.businessId === business.id).length;
  return <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>PET BUSINESS SPACE</Text>
      <ProfileImage uri={business.logoUri} name={business.name} kind="business" size={88} />
      <Text style={styles.title}>{business.name}</Text>
      <Text style={styles.location}><Ionicons name="location-outline" size={16} color={colors.primary} /> {business.address}</Text>
      <Text style={styles.visibility}>{providerPublicEligible
        ? "Your business profile is available in Stores."
        : "Your profile is saved. Public visibility depends on provider approval and activation."}</Text>
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}><Text style={styles.summaryValue}>{business.services.length}</Text><Text style={styles.summaryLabel}>Services</Text></View>
        <View style={styles.summaryCard}><Text style={styles.summaryValue}>{notificationsReady && !notificationsError ? pendingBusinessCount : "—"}</Text><Text style={styles.summaryLabel}>Open inquiries</Text></View>
        <View style={styles.summaryCard}><Text style={styles.summaryValue}>{isReady && !error ? reviewCount : "—"}</Text><Text style={styles.summaryLabel}>Reviews</Text></View>
      </View>
      <View style={styles.badges}>
        <RatingBadge rating={businessRatingSummary(reviews, business.id)} isReady={isReady} error={error} subject={`${business.name} rating`} emptyLabel="No reviews yet" />
      </View>
      {error ? <View style={styles.reviewError}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text><PrimaryButton label="Retry reviews" onPress={() => { void retryLoad(); }} /></View> : null}
      <BusinessImages imageUris={business.imageUris} label={business.name} />
      <View style={styles.descriptionCard}>
        <Text style={styles.description}>{business.description}</Text>
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your services</Text>
        {business.services.map((service) => {
          const category = serviceCategory(service);
          const label = category ? categoryLabel(category) : null;
          return <View key={service.id} style={styles.service}>
            <Text style={styles.serviceName}>{service.name}</Text>
            {service.name !== label ? <Text style={styles.serviceCategory}>{label ? `Category: ${label}` : "Category not set"}</Text> : null}
            <Text style={styles.description}>{service.description}</Text>
            {service.imageUris.length > 0 ? <BusinessImages imageUris={service.imageUris} label={service.name} /> : null}
          </View>;
        })}
      </View>
      <View style={styles.action}>
        <PrimaryButton label="Customer inquiries" onPress={() => router.push("/business/inquiries")} />
        <PrimaryButton label="Manage profile and services" onPress={() => router.push("/setup-profile")} />
        {providerPublicEligible ? <PrimaryButton label="View public business profile" onPress={() => router.push({ pathname: "/stores/[id]", params: { id: business.id } })} /> : null}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { width: "100%", maxWidth: layout.contentMaxWidth, alignSelf: "center", paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: layout.floatingNavClearance, gap: spacing.md },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29 },
  location: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 14 },
  visibility: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  summaryRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  summaryCard: { minWidth: 94, flexGrow: 1, padding: spacing.md, borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  summaryValue: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 21 },
  summaryLabel: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  descriptionCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.lg },
  section: { gap: spacing.md, marginTop: spacing.xl },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 20 },
  service: { gap: spacing.sm, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  serviceName: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  serviceCategory: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 12 },
  action: { marginTop: spacing.lg, gap: spacing.md },
  reviewError: { gap: spacing.sm },
  errorText: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
