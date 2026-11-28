import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

import { colors, fontFamily, spacing } from "@/styles/global";

export function AuthBackButton({ fallback, label, useHistory = true }: {
  fallback: Href;
  label: string;
  useHistory?: boolean;
}) {
  return <Pressable accessibilityLabel={label} accessibilityRole="button"
    onPress={() => { if (useHistory && router.canGoBack()) router.back(); else router.replace(fallback); }}
    style={styles.back}>
    <Ionicons name="arrow-back" size={18} color={colors.primary} />
    <Text style={styles.backText}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
});
