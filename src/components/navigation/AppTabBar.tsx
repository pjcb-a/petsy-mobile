import Ionicons from "@expo/vector-icons/Ionicons";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, layout, spacing } from "@/styles/global";

type TabName = "home" | "sitters" | "requests";

const tabs = [
  { name: "home", label: "Home", href: "/home", icon: "home-outline", activeIcon: "home" },
  { name: "sitters", label: "Find care", href: "/sitters", icon: "search-outline", activeIcon: "search" },
  { name: "requests", label: "Care plans", href: "/requests", icon: "calendar-outline", activeIcon: "calendar" },
] as const;

export function AppTabBar({ active }: { active: TabName }) {
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {tabs.map((tab) => {
        const selected = active === tab.name;
        return (
          <Link key={tab.name} href={tab.href} replace asChild>
            <Pressable
              accessibilityLabel={tab.label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            >
              <Ionicons
                color={selected ? colors.primary : colors.textMuted}
                name={selected ? tab.activeIcon : tab.icon}
                size={layout.iconSize}
              />
              <Text style={[styles.label, selected && styles.activeLabel]}>{tab.label}</Text>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  tab: { flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 2 },
  label: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 11 },
  activeLabel: { color: colors.primary },
  pressed: { opacity: 0.6 },
});
