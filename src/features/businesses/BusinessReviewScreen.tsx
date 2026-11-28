import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { LoadingState } from "@/components/ui/LoadingState";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { Screen } from "@/components/ui/Screen";
import { isValidEmail } from "@/features/profiles/email";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useBusinessReviews } from "./BusinessReviewsStore";
import { useBusinessDirectory } from "./BusinessDirectoryStore";
import { businessReviewRestriction } from "./reviewEligibility";
import { useBusinesses } from "./useBusinesses";

export function BusinessReviewScreen({ businessId }: { businessId: string | undefined }) {
  const { showFeedback } = useFeedback();
  const business = useBusinesses().find((item) => item.id === businessId);
  const { isReady: directoryReady, error: directoryError, retryLoad: retryDirectory } = useBusinessDirectory();
  const { reviews, isReady, error: loadError, retryLoad, submitReview } = useBusinessReviews();
  const { role, accountId } = useRole();
  const { owner } = useProfiles();
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const back = () => router.dismissTo(business ? { pathname: "/stores/[id]", params: { id: business.id } } : "/stores");

  async function submit() {
    if (!business || savingRef.current) return;
    if (score < 1 || !comment.trim()) {
      setError("Choose a star rating and write a review.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await submitReview(business.id, score, comment);
      showFeedback("Review submitted.");
      back();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your review could not be saved. Please try again.");
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (!business && !directoryReady) return <Screen><LoadingState label="Loading business details…" /></Screen>;
  if (!business && directoryError) return <Screen><Text accessibilityRole="alert" style={styles.error}>{directoryError}</Text><PrimaryButton label="Try again" onPress={() => { void retryDirectory(); }} /></Screen>;
  if (!business) return <Screen><Text style={styles.title}>Business unavailable</Text><PrimaryButton label="Back to Stores" onPress={() => router.dismissTo("/stores")} /></Screen>;
  if (!isReady || loadError) return <Screen>
    {loadError ? <View style={styles.section}><Text accessibilityRole="alert" style={styles.error}>{loadError}</Text><PrimaryButton label="Try again" onPress={() => { void retryLoad(); }} /></View> : <LoadingState label="Loading reviews…" />}
  </Screen>;
  const restriction = businessReviewRestriction(business, accountId, reviews);
  if (role !== "owner" || !accountId || restriction || !isValidEmail(owner?.email ?? "")) return <Screen>
    <Text style={styles.title}>Review unavailable</Text>
    <Text style={styles.body}>{restriction === "own-business" ? "You cannot review your own business." : restriction === "already-reviewed" ? "You have already reviewed this business." : "Complete your pet owner profile and email to review."}</Text>
    <PrimaryButton label="Back to business" onPress={back} />
  </Screen>;

  return <Screen>
    <Pressable accessibilityRole="button" onPress={back} style={styles.back}><Ionicons name="arrow-back" color={colors.primary} size={19} /><Text style={styles.backText}>Business details</Text></Pressable>
    <Text style={styles.eyebrow}>PET BUSINESS REVIEW</Text>
    <Text style={styles.title}>Review {business.name}</Text>
    <Text style={styles.body}>Share your rating and a short review.</Text>
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Your rating</Text>
      <View style={styles.stars}>{[1, 2, 3, 4, 5].map((value) => <MotionPressable key={value} accessibilityLabel={`Rate ${business.name} ${value} ${value === 1 ? "star" : "stars"}`} accessibilityRole="radio" accessibilityState={{ selected: score === value }} disabled={saving} onPress={() => { setScore(value); setError(null); }} style={styles.starButton}><Ionicons name={value <= score ? "star" : "star-outline"} size={29} color={colors.warning} /></MotionPressable>)}</View>
      <Text style={styles.sectionTitle}>Your review</Text>
      <TextInput accessibilityLabel="Business review" value={comment} onChangeText={(value) => { setComment(value); setError(null); }} editable={!saving} multiline maxLength={500} placeholder="What should other pet owners know?" placeholderTextColor={colors.textMuted} textAlignVertical="top" style={styles.input} />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <PrimaryButton label={saving ? "Saving review…" : "Submit review"} busy={saving} onPress={() => { void submit(); }} />
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.lg },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28, marginTop: spacing.sm, marginBottom: spacing.md },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  section: { gap: spacing.md, marginTop: spacing.xl, padding: spacing.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  stars: { flexDirection: "row", gap: spacing.xs },
  starButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  input: { minHeight: 100, padding: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, color: colors.text, fontFamily: fontFamily.regular },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
