import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { publicApiRequest } from "@/lib/api";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

type Review = { id: string; score: number; comment: string; createdAt: string };

export function SitterReviews({ providerId }: { providerId: string }) {
  const validProviderId = /^sitter-[0-9a-f-]{36}$/i.test(providerId);
  const [state, setState] = useState<{ id: string; reviews: Review[]; ready: boolean; error: boolean }>(
    { id: "", reviews: [], ready: false, error: false });
  useEffect(() => {
    if (!isBackendConfigured || !validProviderId) return;
    let live = true;
    void publicApiRequest<{ reviews: Review[] }>(`/v1/sitters/${encodeURIComponent(providerId)}/reviews`)
      .then(({ reviews }) => { if (live) setState({ id: providerId, reviews, ready: true, error: false }); })
      .catch(() => { if (live) setState({ id: providerId, reviews: [], ready: true, error: true }); });
    return () => { live = false; };
  }, [providerId, validProviderId]);
  const current = state.id === providerId ? state : { reviews: [], ready: false, error: false };
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.title}>Customer reviews</Text>
    {!isBackendConfigured || !validProviderId ? <Text style={styles.body}>Written reviews are available with a connected Petsy provider profile.</Text>
      : !current.ready ? <Text style={styles.body}>Loading reviews…</Text>
      : current.error ? <Text accessibilityRole="alert" style={styles.body}>Reviews could not be loaded.</Text>
      : !current.reviews.length ? <Text style={styles.body}>No customer reviews yet.</Text>
      : current.reviews.map((review) => <View key={review.id} style={styles.card}>
        <Text accessibilityLabel={`${review.score} out of 5 stars`} style={styles.stars}>
          {"★".repeat(review.score)}{"☆".repeat(5 - review.score)}
        </Text>
        {review.comment ? <Text style={styles.comment}>{review.comment}</Text> : null}
        <Text style={styles.meta}>Pet Owner · {new Date(review.createdAt).toLocaleDateString()}</Text>
      </View>)}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginTop: spacing.xxxl },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 20 },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  card: { gap: spacing.sm, padding: spacing.lg, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.card },
  stars: { color: colors.warning, fontFamily: fontFamily.bold, fontSize: 17 },
  comment: { color: colors.text, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  meta: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 12 },
});
