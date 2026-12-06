import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
  const [closeFocused, setCloseFocused] = useState(false);
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <SafeAreaView edges={["top", "bottom"]} style={styles.backdrop}>
      <Pressable accessibilityLabel="Close sign in" accessibilityRole="button" onPress={onClose} style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View accessibilityViewIsModal style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable accessibilityLabel="Close sign in" accessibilityRole="button" onPress={onClose}
              onFocus={() => setCloseFocused(true)} onBlur={() => setCloseFocused(false)}
              style={[styles.close, closeFocused && styles.closeFocused]}><Ionicons name="close" size={23} color={colors.text} /></Pressable>
          </View>
          <Text style={styles.detail}>{detail}</Text>
          <AuthForm intent={intent} onAuthenticated={onAuthenticated} />
        </View>
      </ScrollView>
    </SafeAreaView>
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
  closeFocused: { borderWidth: 2, borderColor: colors.focus, borderRadius: radius.pill },
});
