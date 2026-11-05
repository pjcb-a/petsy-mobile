import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useRole, type AppRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

type TabName =
  | "home"
  | "dashboard"
  | "sitters"
  | "stores"
  | "bookings"
  | "inbox"
  | "calendar"
  | "settings";

const ownerTabs = [
  {
    name: "home",
    label: "Home",
    href: "/home",
    icon: "home-outline",
    activeIcon: "home",
  },
  {
    name: "sitters",
    label: "Sitters",
    href: "/sitters",
    icon: "search-outline",
    activeIcon: "search",
  },
  {
    name: "stores",
    label: "Stores",
    href: "/stores",
    icon: "storefront-outline",
    activeIcon: "storefront",
  },
  {
    name: "bookings",
    label: "Bookings",
    href: "/bookings",
    icon: "calendar-outline",
    activeIcon: "calendar",
  },
  {
    name: "settings",
    label: "Settings",
    href: "/settings",
    icon: "settings-outline",
    activeIcon: "settings",
  },
] as const;

const sitterTabs = [
  {
    name: "dashboard",
    label: "Home",
    href: "/sitters/home",
    icon: "grid-outline",
    activeIcon: "grid",
  },
  {
    name: "inbox",
    label: "Requests",
    href: "/sitters/inbox",
    icon: "mail-outline",
    activeIcon: "mail",
  },
  {
    name: "calendar",
    label: "Calendar",
    href: "/sitters/calendar",
    icon: "calendar-outline",
    activeIcon: "calendar",
  },
  {
    name: "settings",
    label: "Settings",
    href: "/settings",
    icon: "settings-outline",
    activeIcon: "settings",
  },
] as const;

const businessTabs = [
  {
    name: "dashboard",
    label: "Home",
    href: "/business/home",
    icon: "storefront-outline",
    activeIcon: "storefront",
  },
  {
    name: "settings",
    label: "Settings",
    href: "/settings",
    icon: "settings-outline",
    activeIcon: "settings",
  },
] as const;

const visitorTabs = [
  { name: "home", label: "Explore", href: "/browse", icon: "compass-outline", activeIcon: "compass" },
  { name: "sitters", label: "Sitters", href: "/sitters", icon: "search-outline", activeIcon: "search" },
  { name: "stores", label: "Stores", href: "/stores", icon: "storefront-outline", activeIcon: "storefront" },
  { name: "settings", label: "Join", href: "/sign-in", icon: "person-outline", activeIcon: "person" },
] as const;

export function AppTabBar({
  active,
  mode,
}: {
  active: TabName;
  mode: AppRole | "visitor";
}) {
  const { role } = useRole();
  const [hovered, setHovered] = useState<TabName | null>(null);
  const workspaceRoute = role === "owner" ? "/home" : role === "sitter" ? "/sitters/home" : "/business/home";
  const discoveryTabs = role
    ? [...visitorTabs.slice(0, 3), { name: "settings", label: "My space", href: workspaceRoute, icon: "grid-outline", activeIcon: "grid" } as const]
    : visitorTabs;
  const tabs =
    mode === "visitor"
      ? discoveryTabs
      : mode === "owner"
      ? ownerTabs
      : mode === "sitter"
        ? sitterTabs
        : businessTabs;

  const handleTabPress = (href: string) => {
    router.replace(href as Parameters<typeof router.replace>[0]);
  };

  return (
    <View pointerEvents="box-none" style={styles.positioner}>
      <View accessibilityRole="tablist" style={styles.bar}>
        {tabs.map((tab) => {
          const selected = active === tab.name;
          return (
            <Pressable
              key={tab.name}
              accessibilityLabel={tab.label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) handleTabPress(tab.href);
              }}
              onHoverIn={() => setHovered(tab.name)}
              onHoverOut={() =>
                setHovered((current) => (current === tab.name ? null : current))
              }
              style={({ pressed }) => [
                styles.tab,
                selected && styles.selected,
                hovered === tab.name && !selected && styles.hovered,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                color={selected ? colors.primary : colors.textMuted}
                name={selected ? tab.activeIcon : tab.icon}
                size={layout.iconSize - 2}
              />
              <Text
                numberOfLines={1}
                style={[styles.label, selected && styles.activeLabel]}
              >
                {tab.label}
              </Text>
            </Pressable>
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
    minHeight: 56,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  selected: { backgroundColor: colors.primarySoft },
  hovered: { backgroundColor: colors.surfaceMuted },
  pressed: { opacity: 0.78, transform: [{ scale: 0.96 }] },
  label: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 10 },
  activeLabel: { color: colors.primary },
});
