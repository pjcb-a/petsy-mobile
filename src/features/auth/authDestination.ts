import type { Href } from "expo-router";

const staticDestinations = new Set([
  "/sitters",
  "/choose-role",
  "/setup-profile",
  "/settings",
  "/providers/application",
  "/home",
  "/pets",
  "/bookings",
  "/inquiries",
  "/sitters/home",
  "/sitters/inbox",
  "/sitters/calendar",
  "/sitters/services",
  "/business/home",
  "/business/inquiries",
]);

const bookingDestination = /^\/bookings\/(?:new|rate|receipt|status)\/[a-z0-9-]{1,80}$/i;
const businessDestination = /^\/stores\/business-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/(?:inquire|review)$/i;

export function safeAuthReturnTo(value: unknown): (Href & string) | null {
  if (typeof value !== "string" || value.length > 160) return null;
  return staticDestinations.has(value) || bookingDestination.test(value) || businessDestination.test(value)
    ? value as Href & string
    : null;
}
