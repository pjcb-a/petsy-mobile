import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

const sampleReviews = [
  { icon: "paw" as const, tint: "#f9e7bd", quote: "Finding care that fits our routine felt simple.", detail: "Pet owner story · sample" },
  { icon: "heart" as const, tint: "#dcefeb", quote: "I could explore local options at my own pace.", detail: "Visitor story · sample" },
  { icon: "calendar" as const, tint: "#f7dfe1", quote: "Planning the dates made the next step feel clear.", detail: "Pet owner story · sample" },
];

export function LandingReviews() {
  const { width } = useWindowDimensions();
  const desktop = width >= 840;

  return <View style={styles.section}>
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text style={styles.eyebrow}>CUSTOMER STORIES</Text>
        <Text accessibilityRole="header" style={styles.title}>Good care, shared in their own words.</Text>
      </View>
      <Text style={styles.previewNote}>Review section preview · sample content</Text>
    </View>
    <View style={[styles.cards, desktop && styles.cardsDesktop]}>
      {sampleReviews.map((review, index) => <View key={review.quote} style={[styles.card, desktop && styles.cardDesktop, desktop && index === 1 && styles.middleCard]}>
        <View style={[styles.art, { backgroundColor: review.tint }]}>
          <View style={styles.artCircle}><Ionicons name={review.icon} size={44} color={colors.primary} /></View>
          <View style={styles.artSpark}><Ionicons name="sparkles" size={23} color={colors.warning} /></View>
          <View style={styles.artPill}><Text style={styles.artPillText}>A PETSY MOMENT</Text></View>
        </View>
        <View style={styles.cardContent}>
          <View accessibilityLabel="Five star sample rating" style={styles.stars}>{Array.from({ length: 5 }, (_, star) => <Ionicons key={star} name="star" size={15} color={colors.warning} />)}</View>
          <Text style={styles.quote}>“{review.quote}”</Text>
          <View style={styles.cardFooter}><View style={styles.avatar}><Ionicons name="person" size={18} color={colors.primary} /></View><Text style={styles.detail}>{review.detail}</Text></View>
        </View>
      </View>)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { paddingVertical: spacing.section, gap: spacing.xxl },
  heading: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: spacing.lg },
  headingCopy: { width: "100%", gap: spacing.sm, maxWidth: 600 },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1.4 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 34, lineHeight: 40, letterSpacing: -1.1 },
  previewNote: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  cards: { gap: spacing.lg },
  cardsDesktop: { flexDirection: "row", alignItems: "flex-start", paddingBottom: spacing.xxl },
  card: { overflow: "hidden", borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  cardDesktop: { flex: 1 },
  middleCard: { transform: [{ translateY: spacing.xxl }] },
  art: { minHeight: 150, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  artCircle: { width: 92, height: 92, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.surface },
  artSpark: { position: "absolute", top: 22, right: 26 },
  artPill: { position: "absolute", left: spacing.md, bottom: spacing.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surface },
  artPillText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 9, letterSpacing: 0.8 },
  cardContent: { gap: spacing.md, padding: spacing.xl },
  stars: { flexDirection: "row", gap: 3 },
  quote: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 17, lineHeight: 24 },
  cardFooter: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs },
  avatar: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  detail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
});
