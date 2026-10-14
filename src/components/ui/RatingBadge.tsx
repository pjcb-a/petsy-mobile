import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

export type RatingSummary = { average: number; count: number } | null;

export type RatingBadgeProps = {
  rating: RatingSummary;
  isReady: boolean;
  error: string | null;
  subject: string;
  emptyLabel?: string;
  centered?: boolean;
};

export function ratingBadgeLabel({
  rating,
  isReady,
  error,
  emptyLabel = "No ratings yet",
}: RatingBadgeProps): string {
  if (error) return "Ratings unavailable";
  if (!isReady) return "Loading ratings";
  if (!rating) return emptyLabel;
  return `${rating.average.toFixed(1)} out of 5 from ${rating.count} ${rating.count === 1 ? "rating" : "ratings"}`;
}

export function RatingBadge(props: RatingBadgeProps) {
  const { rating, isReady, error } = props;
  const hasRating = !error && isReady && rating !== null;
  return (
    <View
      accessible
      accessibilityLabel={`${props.subject}: ${ratingBadgeLabel(props)}`}
      style={[
        styles.badge,
        hasRating && styles.ratedBadge,
        props.centered && styles.centered,
      ]}
    >
      <Ionicons
        name={hasRating ? "star" : "star-outline"}
        size={16}
        color={hasRating ? colors.warning : colors.textMuted}
      />
      {hasRating ? (
        <>
          <Text style={styles.score}>{rating.average.toFixed(1)}</Text>
          <Text style={styles.count}>
            /5 · {rating.count} {rating.count === 1 ? "rating" : "ratings"}
          </Text>
        </>
      ) : (
        <Text style={styles.empty}>{ratingBadgeLabel(props)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  ratedBadge: {
    borderColor: colors.warning,
    backgroundColor: colors.warningSoft,
  },
  centered: { alignSelf: "center" },
  score: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 15 },
  count: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 12 },
  empty: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
});
