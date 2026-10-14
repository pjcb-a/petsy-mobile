import Ionicons from "@expo/vector-icons/Ionicons";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily, layout, spacing } from "@/styles/global";

import { BusinessCard } from "./BusinessCard";
import { useBusinessReviews } from "./BusinessReviewsStore";
import { useBusinesses } from "./useBusinesses";

export function StoresScreen() {
  const businesses = useBusinesses();
  const { error, retryLoad } = useBusinessReviews();
  return <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>EXPLORE PET BUSINESSES</Text>
      <Text style={styles.title}>Stores</Text>
      <Text style={styles.subtitle}>Browse local pet services, pictures, and owner reviews.</Text>
      {error ? <View style={styles.reviewError}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text><PrimaryButton label="Retry reviews" onPress={() => { void retryLoad(); }} /></View> : null}
      <View style={styles.list}>
        {businesses.length > 0 ? businesses.map((business) => <BusinessCard key={business.id} business={business} />)
          : <View style={styles.empty}><Ionicons name="storefront-outline" size={28} color={colors.primary} /><Text style={styles.subtitle}>No pet businesses to show yet.</Text></View>}
      </View>
    </ScrollView>
    <AppTabBar active="stores" mode="owner" />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: layout.floatingNavClearance },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29, marginTop: spacing.sm },
  subtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: spacing.sm },
  list: { gap: spacing.md, marginTop: spacing.xxl },
  empty: { alignItems: "center", gap: spacing.sm, padding: spacing.xl },
  reviewError: { gap: spacing.sm, marginTop: spacing.md },
  errorText: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
