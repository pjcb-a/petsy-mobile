import Ionicons from "@expo/vector-icons/Ionicons";
import { Image, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function LandingHeroArt() {
  return <View style={styles.art}>
    <View style={styles.blob} />
    <Image source={require("../../../assets/branding/landing-dog.png")} resizeMode="contain" accessibilityLabel="Happy dog sitting with a raised paw" style={styles.dog} />
    <View style={styles.badge}><Ionicons name="location-outline" size={20} color={colors.primary} /><View><Text style={styles.badgeTitle}>Around Naga</Text><Text style={styles.badgeDetail}>Care close to home</Text></View></View>
    <View style={styles.spark}><Ionicons name="sparkles" size={26} color={colors.warning} /></View>
  </View>;
}

const styles = StyleSheet.create({
  art: { width: "100%", height: 430, maxWidth: 560, alignSelf: "center", justifyContent: "flex-end" },
  blob: { position: "absolute", top: "10%", right: "-15%", bottom: "2%", left: "7%", borderRadius: 220, backgroundColor: "#ffb627", transform: [{ rotate: "-18deg" }] },
  dog: { width: "100%", height: "100%" },
  badge: { position: "absolute", left: 0, bottom: 23, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.card, backgroundColor: colors.surface, shadowColor: colors.text, shadowOpacity: 0.12, shadowRadius: 12, elevation: 3 },
  badgeTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 13 },
  badgeDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 11 },
  spark: { position: "absolute", top: 26, left: 17 },
});
