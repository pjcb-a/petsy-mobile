import type { AppRole } from "@/features/roles/RoleStore";

import type { TabName } from "./AppTabBar";

// undefined hides the bar; null leaves it visible with no selected tab.
export function navigationForPath(pathname: string, mode: AppRole | "visitor"): TabName | null | undefined {
  if (pathname === "/" || pathname === "/browse") return mode === "owner" ? null : "home";
  if (pathname === "/sitters" || (/^\/sitters\/[^/]+$/.test(pathname)
    && !["/sitters/home", "/sitters/inbox", "/sitters/calendar"].includes(pathname)))
    return mode === "sitter" || mode === "pet-business" ? null : "sitters";
  if (pathname === "/stores" || /^\/stores\/[^/]+$/.test(pathname))
    return mode === "sitter" || mode === "pet-business" ? null : "stores";
  if (mode === "owner") {
    if (pathname === "/home") return "home";
    if (pathname === "/bookings") return "bookings";
    if (pathname === "/pets" || pathname === "/settings") return "settings";
  }
  if (mode === "sitter") {
    if (pathname === "/sitters/home") return "dashboard";
    if (pathname === "/sitters/inbox") return "inbox";
    if (pathname === "/sitters/calendar") return "calendar";
    if (pathname === "/settings") return "settings";
  }
  if (mode === "pet-business") {
    if (pathname === "/business/home") return "dashboard";
    if (pathname === "/business/inquiries") return "requests";
    if (pathname === "/settings") return "settings";
  }
}
