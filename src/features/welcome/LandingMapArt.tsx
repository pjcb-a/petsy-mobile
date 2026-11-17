import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function LandingMapArt() {
  return <View accessible accessibilityLabel="Illustrated map of pet care around Naga City" style={styles.art}>
    <View style={styles.map}>
      <View style={styles.parkNorth} />
      <View style={styles.blockNorth} />
      <View style={styles.parkSouth} />
      <View style={styles.blockSouth} />
      <View style={styles.roadNorth} />
      <View style={styles.roadSouth} />
      <View style={styles.roadWest} />
      <View style={styles.roadEast} />
      <View style={styles.sitterPin}><Ionicons name="paw" size={17} color={colors.primary} /></View>
      <View style={styles.businessPin}><Ionicons name="storefront" size={17} color={colors.primary} /></View>
      <View style={styles.cityPin}><Ionicons name="location" size={28} color={colors.textOnPrimary} /></View>
      <View style={styles.cityLabel}><Text style={styles.cityLabelText}>NAGA CITY</Text></View>
    </View>
    <View style={styles.badgeTop}><Ionicons name="heart" size={20} color={colors.error} /><Text style={styles.badgeText}>Care for every paw</Text></View>
    <View style={styles.badgeBottom}><Ionicons name="location-outline" size={20} color={colors.primary} /><Text style={styles.badgeText}>Explore around Naga</Text></View>
    <View style={styles.spark}><Ionicons name="sparkles" size={26} color={colors.warning} /></View>
  </View>;
}

const styles = StyleSheet.create({
  art: {
    minHeight: 320,
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    overflow: "hidden",
  },
  map: {
    position: "absolute",
    top: 28,
    right: 28,
    bottom: 28,
    left: 28,
    borderWidth: 6,
    borderColor: colors.surface,
    borderRadius: 28,
    backgroundColor: "#edf3e2",
    overflow: "hidden",
  },
  parkNorth: { position: "absolute", top: "4%", left: "-6%", width: "43%", height: "39%", borderRadius: 32, backgroundColor: "#d3e7bd", transform: [{ rotate: "-12deg" }] },
  blockNorth: { position: "absolute", top: "-9%", right: "1%", width: "42%", height: "43%", borderRadius: 32, backgroundColor: "#f6e8a7", transform: [{ rotate: "15deg" }] },
  parkSouth: { position: "absolute", bottom: "-8%", left: "4%", width: "48%", height: "44%", borderRadius: 36, backgroundColor: "#d9eac8", transform: [{ rotate: "11deg" }] },
  blockSouth: { position: "absolute", bottom: "-4%", right: "-4%", width: "38%", height: "39%", borderRadius: 32, backgroundColor: "#f7e8aa", transform: [{ rotate: "-14deg" }] },
  roadNorth: { position: "absolute", top: "31%", left: "-15%", width: "130%", height: 17, borderRadius: radius.pill, backgroundColor: colors.surface, transform: [{ rotate: "-10deg" }] },
  roadSouth: { position: "absolute", top: "69%", left: "-15%", width: "130%", height: 17, borderRadius: radius.pill, backgroundColor: colors.surface, transform: [{ rotate: "14deg" }] },
  roadWest: { position: "absolute", top: "-23%", left: "26%", width: 17, height: "145%", borderRadius: radius.pill, backgroundColor: colors.surface, transform: [{ rotate: "-17deg" }] },
  roadEast: { position: "absolute", top: "-23%", right: "26%", width: 17, height: "145%", borderRadius: radius.pill, backgroundColor: colors.surface, transform: [{ rotate: "17deg" }] },
  sitterPin: { position: "absolute", top: "20%", left: "17%", width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderWidth: 2, borderColor: colors.primarySoft, backgroundColor: colors.surface },
  businessPin: { position: "absolute", bottom: "17%", right: "16%", width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderWidth: 2, borderColor: colors.primarySoft, backgroundColor: colors.surface },
  cityPin: { position: "absolute", top: "37%", left: "42%", width: 54, height: 54, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderWidth: 4, borderColor: colors.surface, backgroundColor: colors.primary },
  cityLabel: { position: "absolute", top: "62%", left: "36%", paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surface },
  cityLabelText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 0.8 },
  badgeTop: { position: "absolute", top: 22, right: 14, flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface },
  badgeBottom: { position: "absolute", bottom: 20, left: 12, flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface },
  badgeText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 12 },
  spark: { position: "absolute", left: 20, top: 32 },
});
