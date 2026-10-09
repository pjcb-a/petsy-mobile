import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily } from "@/styles/global";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={[styles.symbol, compact && styles.compactSymbol]}>
        <Ionicons color={colors.textOnPrimary} name="paw" size={compact ? 17 : 21} />
      </View>
      <Text style={[styles.wordmark, compact && styles.compactWordmark]}>petsy</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  symbol: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  compactSymbol: { width: 28, height: 28, borderRadius: 9 },
  wordmark: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 24, letterSpacing: -1.2 },
  compactWordmark: { fontSize: 21 },
});
