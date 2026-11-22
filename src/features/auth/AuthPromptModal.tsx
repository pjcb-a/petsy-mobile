import Ionicons from "@expo/vector-icons/Ionicons";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";
import type { MarketplaceIntent } from "@/features/roles/marketplaceIntent";

import { AuthForm } from "./AuthForm";

export function AuthPromptModal({ visible, title, detail, onClose, onAuthenticated, intent }: {
  visible: boolean;
  title: string;
  detail: string;
  onClose: () => void;
  onAuthenticated: () => void;
  intent?: MarketplaceIntent;
}) {
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.backdrop}>
      <Pressable accessibilityLabel="Close sign in" accessibilityRole="button" onPress={onClose} style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={styles.close}><Ionicons name="close" size={23} color={colors.text} /></Pressable>
          </View>
          <Text style={styles.detail}>{detail}</Text>
          <AuthForm intent={intent} onAuthenticated={onAuthenticated} />
        </View>
      </ScrollView>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center", backgroundColor: "rgba(20, 28, 28, 0.55)" },
  scroll: { flexGrow: 1, justifyContent: "center", padding: spacing.lg },
  card: { width: "100%", maxWidth: 480, alignSelf: "center", padding: spacing.xl, gap: spacing.lg, borderRadius: radius.modal, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  title: { flex: 1, color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 21 },
  detail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
