import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function LandingMapArt() {
  return <View accessible accessibilityLabel="Illustrated map of pet care around Naga City" style={styles.art}>
    <View style={styles.parkLeft} />
    <View style={styles.parkRight} />
    <View style={styles.roadOne} />
    <View style={styles.roadTwo} />
    <View style={styles.roadThree} />
    <View style={styles.sitterPin}><Ionicons name="paw" size={17} color={colors.primary} /></View>
    <View style={styles.storePin}><Ionicons name="storefront-outline" size={18} color={colors.primary} /></View>
    <View style={styles.cityPin}><Ionicons name="location" size={26} color={colors.textOnPrimary} /></View>
    <View style={styles.cityLabel}><Text style={styles.cityLabelText}>NAGA CITY</Text></View>
  </View>;
}

const styles = StyleSheet.create({
  art: { width: "100%", minHeight: 240, overflow: "hidden", backgroundColor: "#E6F1E7" },
  parkLeft: { position: "absolute", top: -42, left: -20, width: "48%", height: 185, borderRadius: 90, backgroundColor: "#D4E7CF", transform: [{ rotate: "-20deg" }] },
  parkRight: { position: "absolute", right: -32, bottom: -54, width: "45%", height: 185, borderRadius: 90, backgroundColor: "#D4E7CF", transform: [{ rotate: "18deg" }] },
  roadOne: { position: "absolute", top: 74, left: -40, width: "125%", height: 18, borderRadius: radius.pill, backgroundColor: colors.surface, transform: [{ rotate: "-13deg" }] },
  roadTwo: { position: "absolute", bottom: 60, left: -40, width: "125%", height: 18, borderRadius: radius.pill, backgroundColor: colors.surface, transform: [{ rotate: "13deg" }] },
  roadThree: { position: "absolute", top: -42, left: "44%", width: 18, height: 330, borderRadius: radius.pill, backgroundColor: colors.surface, transform: [{ rotate: "23deg" }] },
  sitterPin: { position: "absolute", top: 28, left: "19%", width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.surface },
  storePin: { position: "absolute", right: "16%", bottom: 25, width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.surface },
  cityPin: { position: "absolute", top: 83, left: "45%", width: 52, height: 52, alignItems: "center", justifyContent: "center", borderWidth: 4, borderColor: colors.surface, borderRadius: radius.pill, backgroundColor: colors.primary },
  cityLabel: { position: "absolute", top: 146, left: "40%", paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surface },
  cityLabelText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 0.9 },
});
