import type Ionicons from "@expo/vector-icons/Ionicons";
import type { Href } from "expo-router";
import type { ComponentProps } from "react";

import type { AppRole } from "@/features/roles/RoleStore";

export type NavigationMode = AppRole | "provider-pending" | "visitor";
export type TabName = "home" | "dashboard" | "sitters" | "stores" | "bookings" | "inbox" | "calendar" | "requests" | "settings";

export type NavigationItem = {
  id: TabName;
  label: string;
  href: Href;
  icon: ComponentProps<typeof Ionicons>["name"];
  activeIcon: ComponentProps<typeof Ionicons>["name"];
  matches: (pathname: string) => boolean;
  access: "public" | "guest-only" | "authenticated" | AppRole;
  badge?: "pending-requests";
};

const isExplore = (path: string) => path === "/" || path === "/browse";
const isSitterDiscovery = (path: string) => path === "/sitters" ||
  (/^\/sitters\/[^/]+$/.test(path) && !["/sitters/home", "/sitters/inbox", "/sitters/calendar"].includes(path));
const isStoreDiscovery = (path: string) => path === "/stores" || /^\/stores\/[^/]+$/.test(path);
const isBookingDetails = (path: string) => /^\/bookings\/(?:status|receipt)\/[^/]+$/.test(path);
const isSettings = (path: string) => path === "/settings";

export const isPublicNavigationPath = (path: string) =>
  isExplore(path) || isSitterDiscovery(path) || isStoreDiscovery(path);

export const navigationConfig = {
  visitor: {
    items: [
      { id: "home", label: "Explore", href: "/", icon: "compass-outline", activeIcon: "compass", matches: isExplore, access: "public" },
      { id: "sitters", label: "Sitters", href: "/sitters", icon: "search-outline", activeIcon: "search", matches: isSitterDiscovery, access: "public" },
      { id: "stores", label: "Stores", href: "/stores", icon: "storefront-outline", activeIcon: "storefront", matches: isStoreDiscovery, access: "public" },
      { id: "settings", label: "Join", href: "/sign-in", icon: "person-outline", activeIcon: "person", matches: (path) => path === "/sign-in", access: "guest-only" },
    ],
  },
  owner: {
    items: [
      { id: "home", label: "Home", href: "/home", icon: "home-outline", activeIcon: "home", matches: (path) => path === "/home", access: "owner" },
      { id: "sitters", label: "Sitters", href: "/sitters", icon: "search-outline", activeIcon: "search", matches: isSitterDiscovery, access: "public" },
      { id: "stores", label: "Stores", href: "/stores", icon: "storefront-outline", activeIcon: "storefront", matches: isStoreDiscovery, access: "public" },
      { id: "bookings", label: "Bookings", href: "/bookings", icon: "calendar-outline", activeIcon: "calendar", matches: (path) => path === "/bookings" || isBookingDetails(path), access: "owner" },
      { id: "settings", label: "Settings", href: "/settings", icon: "settings-outline", activeIcon: "settings", matches: (path) => isSettings(path) || path === "/pets", access: "authenticated" },
    ],
  },
  sitter: {
    items: [
      { id: "dashboard", label: "Home", href: "/sitters/home", icon: "grid-outline", activeIcon: "grid", matches: (path) => path === "/sitters/home", access: "sitter" },
      { id: "home", label: "Explore", href: "/", icon: "compass-outline", activeIcon: "compass", matches: isExplore, access: "public" },
      { id: "inbox", label: "Requests", href: "/sitters/inbox", icon: "mail-outline", activeIcon: "mail", matches: (path) => path === "/sitters/inbox", access: "sitter", badge: "pending-requests" },
      { id: "calendar", label: "Calendar", href: "/sitters/calendar", icon: "calendar-outline", activeIcon: "calendar", matches: (path) => path === "/sitters/calendar", access: "sitter" },
      { id: "settings", label: "Settings", href: "/settings", icon: "settings-outline", activeIcon: "settings", matches: isSettings, access: "authenticated" },
    ],
  },
  "pet-business": {
    items: [
      { id: "dashboard", label: "Home", href: "/business/home", icon: "storefront-outline", activeIcon: "storefront", matches: (path) => path === "/business/home", access: "pet-business" },
      { id: "home", label: "Explore", href: "/", icon: "compass-outline", activeIcon: "compass", matches: isExplore, access: "public" },
      { id: "requests", label: "Requests", href: "/business/inquiries", icon: "mail-outline", activeIcon: "mail", matches: (path) => path === "/business/inquiries", access: "pet-business", badge: "pending-requests" },
      { id: "settings", label: "Settings", href: "/settings", icon: "settings-outline", activeIcon: "settings", matches: isSettings, access: "authenticated" },
    ],
  },
  "provider-pending": {
    items: [
      { id: "home", label: "Explore", href: "/", icon: "compass-outline", activeIcon: "compass", matches: isExplore, access: "public" },
      { id: "sitters", label: "Sitters", href: "/sitters", icon: "search-outline", activeIcon: "search", matches: isSitterDiscovery, access: "public" },
      { id: "stores", label: "Stores", href: "/stores", icon: "storefront-outline", activeIcon: "storefront", matches: isStoreDiscovery, access: "public" },
      { id: "settings", label: "Status", href: "/settings", icon: "person-outline", activeIcon: "person", matches: isSettings, access: "authenticated" },
    ],
  },
  admin: {
    items: [
      { id: "dashboard", label: "Admin", href: "/admin" as Href, icon: "shield-outline", activeIcon: "shield", matches: (path) => path === "/admin", access: "admin" },
      { id: "home", label: "Explore", href: "/", icon: "compass-outline", activeIcon: "compass", matches: isExplore, access: "public" },
      { id: "sitters", label: "Sitters", href: "/sitters", icon: "search-outline", activeIcon: "search", matches: isSitterDiscovery, access: "public" },
      { id: "stores", label: "Stores", href: "/stores", icon: "storefront-outline", activeIcon: "storefront", matches: isStoreDiscovery, access: "public" },
      { id: "settings", label: "Settings", href: "/settings", icon: "settings-outline", activeIcon: "settings", matches: isSettings, access: "authenticated" },
    ],
  },
} satisfies Record<NavigationMode, { items: readonly NavigationItem[] }>;
