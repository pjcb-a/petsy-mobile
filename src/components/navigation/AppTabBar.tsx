import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { NotificationBadge } from "@/components/ui/NotificationBadge";
import { useNotifications } from "@/features/notifications/NotificationStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { navigationConfig, type NavigationItem, type NavigationMode, type TabName } from "./navigationConfig";

export function AppTabBar({
  active,
  mode,
}: {
  active: TabName | null;
  mode: NavigationMode;
}) {
  const { pendingRequestCount } = useNotifications();
  const { width } = useWindowDimensions();
  const [hovered, setHovered] = useState<TabName | null>(null);
  const [focused, setFocused] = useState<TabName | null>(null);
  const tabs: readonly NavigationItem[] = navigationConfig[mode].items;

  return (
    <View pointerEvents="box-none" style={[styles.positioner, width < 360 && styles.narrowPositioner]}>
      <View accessibilityRole="tablist" style={styles.bar}>
        {tabs.map((tab) => {
          const selected = active === tab.id;
          const badgeCount = tab.badge === "pending-requests" ? pendingRequestCount : 0;
          return (
            <MotionPressable
              key={tab.id}
              accessibilityLabel={badgeCount > 0 ? `${tab.label}, ${badgeCount} pending` : tab.label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) router.navigate(tab.href);
              }}
              onHoverIn={() => setHovered(tab.id)}
              onHoverOut={() =>
                setHovered((current) => (current === tab.id ? null : current))
              }
              onFocus={() => setFocused(tab.id)}
              onBlur={() => setFocused((current) => current === tab.id ? null : current)}
              style={[
                styles.tab,
                selected && styles.selected,
                hovered === tab.id && !selected && styles.hovered,
                focused === tab.id && styles.focused,
              ]}
            >
              <View style={styles.iconContainer}>
                <Ionicons
                  color={selected ? colors.primary : colors.textMuted}
                  name={selected ? tab.activeIcon : tab.icon}
                  size={layout.iconSize - 2}
                />
                <NotificationBadge count={badgeCount} />
              </View>
              <Text
                numberOfLines={1}
                style={[styles.label, selected && styles.activeLabel]}
              >
                {tab.label}
              </Text>
            </MotionPressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  positioner: {
    position: "absolute",
    left: spacing.xl,
    right: spacing.xl,
    bottom: spacing.md,
    alignItems: "center",
  },
  narrowPositioner: { left: spacing.xs, right: spacing.xs },
  bar: {
    width: "100%",
    maxWidth: 430,
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: spacing.xs,
    shadowColor: colors.text,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  tab: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: layout.minimumTouchTarget,
    minHeight: 56,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  selected: { backgroundColor: colors.primarySoft },
  iconContainer: { width: layout.iconSize - 2, height: layout.iconSize - 2 },
  hovered: { backgroundColor: colors.surfaceMuted },
  focused: { borderWidth: 2, borderColor: colors.focus },
  label: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 10 },
  activeLabel: { color: colors.primary },
});
