import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius } from "@/styles/global";

export function NotificationBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <View pointerEvents="none" style={styles.badge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={styles.text}>{count > 99 ? "99+" : count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: "absolute",
    top: -8,
    right: -13,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.error,
    borderColor: colors.surface,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 9, lineHeight: 12 },
});
