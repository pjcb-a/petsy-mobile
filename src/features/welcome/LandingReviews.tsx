import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { useBusinessReviews } from "@/features/businesses/BusinessReviewsStore";
import { useBusinesses } from "@/features/businesses/useBusinesses";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function LandingReviews({ desktop }: { desktop: boolean }) {
  const { reviews, isReady, error } = useBusinessReviews();
  const businesses = useBusinesses();
  const published = new Map(businesses.map((business) => [business.id, business]));
  const visible = isReady && !error
    ? reviews.filter((review) => published.has(review.businessId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 2)
    : [];
  if (!visible.length) return null;

  return <View style={styles.section}>
    <View style={styles.heading}>
      <Text style={styles.eyebrow}>FROM PET OWNERS</Text>
      <Text accessibilityRole="header" style={styles.title}>Words from our community.</Text>
      <Text style={styles.description}>Reviews of pet businesses on Petsy.</Text>
    </View>
    <View style={[styles.cards, desktop && styles.cardsDesktop]}>
      {visible.map((review) => <MotionPressable
        key={review.id}
        hoverScale={1.012}
        accessibilityRole="button"
        accessibilityLabel={`Read ${review.reviewerName}'s review of ${published.get(review.businessId)?.name}`}
        onPress={() => router.push({ pathname: "/stores/[id]", params: { id: review.businessId } })}
        style={styles.card}
      >
        <Text style={styles.score}>{"★".repeat(review.score)}{"☆".repeat(5 - review.score)}</Text>
        <Text style={styles.quote} numberOfLines={4}>“{review.comment}”</Text>
        <View style={styles.cardFooter}>
          <View style={styles.cardAttribution}>
            <Text style={styles.reviewer}>{review.reviewerName}</Text>
            <Text style={styles.business} numberOfLines={1}>Review of {published.get(review.businessId)?.name}</Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={colors.primary} />
        </View>
      </MotionPressable>)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: spacing.xxl, marginTop: spacing.xxxl },
  heading: { gap: spacing.sm },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1.5 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 36, lineHeight: 42, letterSpacing: -1.3 },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 23 },
  cards: { gap: spacing.lg },
  cardsDesktop: { flexDirection: "row" },
  card: { flex: 1, minHeight: 210, justifyContent: "space-between", gap: spacing.lg, padding: spacing.xxl, borderWidth: 1, borderColor: colors.border, borderRadius: radius.modal, backgroundColor: colors.surface },
  score: { color: "#D58D18", fontFamily: fontFamily.bold, fontSize: 16, letterSpacing: 2 },
  quote: { flex: 1, color: colors.text, fontFamily: fontFamily.bold, fontSize: 19, lineHeight: 27 },
  cardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  cardAttribution: { flex: 1, gap: 2 },
  reviewer: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 13 },
  business: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
});
