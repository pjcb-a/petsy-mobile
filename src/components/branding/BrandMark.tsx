import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily } from "@/styles/global";

export function BrandPaw({ size = 34 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.34),
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons
        color={colors.textOnPrimary}
        name="paw"
        size={Math.round(size * 0.62)}
      />
    </View>
  );
}

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.row}>
      <BrandPaw size={compact ? 28 : 34} />
      <Text style={[styles.wordmark, compact && styles.compactWordmark]}>
        petsy
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  wordmark: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 24,
    letterSpacing: -1.2,
  },
  compactWordmark: { fontSize: 21 },
});
