import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, radius, spacing } from "@/styles/global";

import { NotificationsPanel } from "./NotificationsPanel";

export function NotificationsModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const panelHeight = Math.min(560, Math.max(0, height - insets.top - insets.bottom - spacing.xxl));

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <SafeAreaView edges={["top", "bottom"]} style={styles.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close notifications" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View accessibilityViewIsModal style={[styles.panel, { height: panelHeight }]}>
        {visible ? <NotificationsPanel onClose={onClose} /> : null}
      </View>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.md, backgroundColor: "rgba(20, 28, 28, 0.55)" },
  panel: { width: "100%", maxWidth: 560, borderRadius: radius.modal, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: "hidden" },
});
