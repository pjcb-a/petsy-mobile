import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

// There is no trusted certification integration. Owners and seed data cannot set this status.
export function CertificationBadge() {
  return <View accessibilityLabel="Certification status: Not verified" style={styles.badge}>
    <Ionicons name="shield-outline" size={15} color={colors.textMuted} />
    <Text style={styles.text}>Not verified</Text>
  </View>;
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surfaceMuted },
  text: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
});
