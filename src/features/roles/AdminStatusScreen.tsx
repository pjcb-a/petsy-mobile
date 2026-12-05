import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { colors, fontFamily, spacing } from "@/styles/global";

export function AdminStatusScreen() {
  return <Screen><View style={styles.content}>
    <Text style={styles.title}>Admin account</Text>
    <Text style={styles.description}>Your Admin role is active. Provider review tools are planned for the next phase.</Text>
  </View></Screen>;
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 26 },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
});
