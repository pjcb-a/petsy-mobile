import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { NotificationBadge } from "@/components/ui/NotificationBadge";
import { useNotifications } from "@/features/notifications/NotificationStore";
import { colors, layout, radius, spacing } from "@/styles/global";

export function NotificationButton({ onPress }: { onPress: () => void }) {
  const { unreadCount } = useNotifications();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={
        unreadCount > 0
          ? `Notifications, ${unreadCount} unread`
          : "Notifications"
      }
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.button,
        hovered && styles.hovered,
        focused && styles.focused,
      ]}
    >
      <View style={styles.icon}>
        <Ionicons
          name="notifications-outline"
          size={layout.iconSize}
          color={colors.primary}
        />
        <NotificationBadge count={unreadCount} style={styles.badge} />
      </View>
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    marginRight: spacing.sm,
    width: layout.minimumTouchTarget,
    height: layout.minimumTouchTarget,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: { width: layout.iconSize, height: layout.iconSize },
  badge: { right: -9 },
  hovered: { backgroundColor: colors.surfaceMuted },
  focused: { borderColor: colors.focus, borderWidth: 2 },
});
