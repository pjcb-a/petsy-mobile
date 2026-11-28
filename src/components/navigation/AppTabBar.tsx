import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { NotificationBadge } from "@/components/ui/NotificationBadge";
import { useAuth } from "@/features/auth/AuthStore";
import { useNotifications } from "@/features/notifications/NotificationStore";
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
  | "requests"
  | "notifications"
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
    name: "notifications",
    label: "Alerts",
    href: "/notifications",
    icon: "notifications-outline",
    activeIcon: "notifications",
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
    name: "home",
    label: "Explore",
    href: "/",
    icon: "compass-outline",
    activeIcon: "compass",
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
    name: "notifications",
    label: "Alerts",
    href: "/notifications",
    icon: "notifications-outline",
    activeIcon: "notifications",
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
    name: "home",
    label: "Explore",
    href: "/",
    icon: "compass-outline",
    activeIcon: "compass",
  },
  {
    name: "requests",
    label: "Requests",
    href: "/business/inquiries",
    icon: "mail-outline",
    activeIcon: "mail",
  },
  {
    name: "notifications",
    label: "Alerts",
    href: "/notifications",
    icon: "notifications-outline",
    activeIcon: "notifications",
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
  { name: "home", label: "Explore", href: "/", icon: "compass-outline", activeIcon: "compass" },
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
  const { user } = useAuth();
  const { pendingRequestCount, unreadCount } = useNotifications();
  const [hovered, setHovered] = useState<TabName | null>(null);
  const workspaceRoute = role === "owner" ? "/home" : role === "sitter" ? "/sitters/home" : "/business/home";
  const discoveryTabs = role
    ? [...visitorTabs.slice(0, 3), { name: "settings", label: "My space", href: workspaceRoute, icon: "grid-outline", activeIcon: "grid" } as const]
    : user
      ? [...visitorTabs.slice(0, 3), { name: "settings", label: "Setup", href: "/choose-role", icon: "person-outline", activeIcon: "person" } as const]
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
          const badgeCount = mode === "visitor" || role !== mode ? 0
            : tab.name === "notifications" ? unreadCount
              : tab.name === "inbox" || tab.name === "requests" ? pendingRequestCount : 0;
          const badgeLabel = tab.name === "notifications" ? "unread" : "pending";
          return (
            <MotionPressable
              key={tab.name}
              accessibilityLabel={badgeCount > 0 ? `${tab.label}, ${badgeCount} ${badgeLabel}` : tab.label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) handleTabPress(tab.href);
              }}
              onHoverIn={() => setHovered(tab.name)}
              onHoverOut={() =>
                setHovered((current) => (current === tab.name ? null : current))
              }
              style={[
                styles.tab,
                selected && styles.selected,
                hovered === tab.name && !selected && styles.hovered,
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
    minWidth: 0,
    minHeight: 56,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  selected: { backgroundColor: colors.primarySoft },
  iconContainer: { width: layout.iconSize - 2, height: layout.iconSize - 2 },
  hovered: { backgroundColor: colors.surfaceMuted },
  label: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 10 },
  activeLabel: { color: colors.primary },
});
