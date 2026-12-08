import { useBookings } from "@/features/bookings/BookingStore";
import { useRole, workspaceForRole } from "@/features/roles/RoleStore";
import { apiRequest } from "@/lib/api";
import { isBackendConfigured } from "@/lib/backendConfig";
import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

export type AppNotification = {
  id: string;
  kind: "booking_requested" | "booking_quoted" | "booking_accepted" | "booking_declined" | "booking_cancelled" | "booking_completed" | "business_inquiry" | "provider_application_update";
  referenceId: string;
  createdAt: string;
  readAt: string | null;
};

type NotificationResponse = {
  notifications: AppNotification[];
  unreadCount: number;
  pendingBusinessCount: number;
};

type NotificationStoreValue = NotificationResponse & {
  pendingRequestCount: number;
  isReady: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  markBusinessInquiriesRead: (inquiryIds: string[]) => Promise<void>;
  noteInquiryHandled: (pendingCount: number) => void;
};

const NotificationContext = createContext<NotificationStoreValue | null>(null);
const empty: NotificationResponse = { notifications: [], unreadCount: 0, pendingBusinessCount: 0 };

export function NotificationProvider({ children }: PropsWithChildren) {
  const { accountId, activeSitterId, role } = useRole();
  const { bookings, isReady: bookingsReady } = useBookings();
  const bookingVersion = bookings
    .filter((booking) => role === "sitter" ? booking.sitterId === activeSitterId
      : role === "owner" ? booking.ownerAccountId === accountId : false)
    .map((booking) => `${booking.id}:${booking.revision ?? booking.status}`).join("|");
  const key = accountId && role && role !== "admin" ? `${accountId}:${role}` : null;
  const [loaded, setLoaded] = useState<{ key: string; data: NotificationResponse } | null>(null);
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
  const refreshVersion = useRef(0);
  const currentKey = useRef(key);
  const data = loaded?.key === key ? loaded.data : empty;
  const error = loadError?.key === key ? loadError.message : null;

  useEffect(() => { currentKey.current = key; }, [key]);

  const refresh = useCallback(async () => {
    if (!isBackendConfigured || !key) return;
    const version = ++refreshVersion.current;
    try {
      const next = await apiRequest<NotificationResponse & { accountId: string; role: unknown }>("/v1/me/notifications");
      if (`${next.accountId}:${workspaceForRole(next.role)}` !== key) throw new Error("Notification workspace changed.");
      if (version === refreshVersion.current && key === currentKey.current) {
        setLoaded({ key, data: next });
        setLoadError(null);
      }
    } catch {
      if (version === refreshVersion.current && key === currentKey.current)
        setLoadError({ key, message: "Notifications could not be refreshed. Try again." });
    }
  }, [key]);

  useEffect(() => {
    if (!bookingsReady || !key) return;
    const timer = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(timer);
  }, [bookingVersion, bookingsReady, key, refresh]);

  useEffect(() => {
    if (!isBackendConfigured || !key) return;
    const checkIfActive = () => {
      if (Platform.OS === "web" && document.visibilityState !== "visible") return;
      void refresh();
    };
    const appState = Platform.OS === "web" ? null : AppState.addEventListener("change", (state) => {
      if (state === "active") checkIfActive();
    });
    if (Platform.OS === "web") document.addEventListener("visibilitychange", checkIfActive);
    return () => {
      appState?.remove();
      if (Platform.OS === "web") document.removeEventListener("visibilitychange", checkIfActive);
    };
  }, [key, refresh]);

  const markRead = useCallback(async (id: string) => {
    if (!key) return;
    const result = await apiRequest<{ notification: AppNotification }>(`/v1/me/notifications/${id}/read`, { method: "PUT" });
    if (key !== currentKey.current) return;
    refreshVersion.current++;
    setLoaded((current) => {
      if (current?.key !== key) return current;
      const wasUnread = current.data.notifications.some((item) => item.id === id && !item.readAt);
      return { key, data: {
        ...current.data,
        unreadCount: Math.max(0, current.data.unreadCount - Number(wasUnread)),
        notifications: current.data.notifications.map((item) => item.id === id ? result.notification : item),
      } };
    });
  }, [key]);

  const markAllRead = useCallback(async () => {
    if (!key) return;
    await apiRequest<{ unreadCount: number }>("/v1/me/notifications/read-all", { method: "PUT" });
    if (key !== currentKey.current) return;
    refreshVersion.current++;
    const readAt = new Date().toISOString();
    setLoaded((current) => current?.key === key ? { key, data: {
      ...current.data,
      unreadCount: 0,
      notifications: current.data.notifications.map((item) => item.readAt ? item : { ...item, readAt }),
    } } : current);
  }, [key]);

  const markBusinessInquiriesRead = useCallback(async (inquiryIds: string[]) => {
    if (!key || role !== "pet-business" || inquiryIds.length === 0) return;
    const result = await apiRequest<{ unreadCount: number }>("/v1/me/notifications/business-inquiries/read", {
      method: "PUT", body: JSON.stringify({ inquiryIds }),
    });
    if (key !== currentKey.current) return;
    refreshVersion.current++;
    const readAt = new Date().toISOString();
    const visibleIds = new Set(inquiryIds);
    setLoaded((current) => current?.key === key ? { key, data: {
      ...current.data,
      unreadCount: result.unreadCount,
      notifications: current.data.notifications.map((item) => item.kind === "business_inquiry" && visibleIds.has(item.referenceId) && !item.readAt
        ? { ...item, readAt } : item),
    } } : current);
  }, [key, role]);

  const noteInquiryHandled = useCallback((pendingCount: number) => {
    if (key !== currentKey.current) return;
    refreshVersion.current++;
    setLoaded((current) => current?.key === key ? { key, data: {
      ...current.data,
      pendingBusinessCount: pendingCount,
    } } : current);
  }, [key]);

  const pendingRequestCount = !isBackendConfigured ? 0 : role === "sitter"
    ? bookings.filter((booking) => booking.sitterId === activeSitterId && booking.status === "pending").length
    : role === "pet-business" ? data.pendingBusinessCount : 0;
  const value = useMemo(() => ({
    ...data, pendingRequestCount, isReady: !isBackendConfigured || !key || loaded?.key === key,
    error, refresh, markRead, markAllRead, markBusinessInquiriesRead, noteInquiryHandled,
  }), [data, pendingRequestCount, key, loaded, error, refresh, markRead, markAllRead, markBusinessInquiriesRead, noteInquiryHandled]);
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications() {
  const value = useContext(NotificationContext);
  if (!value) throw new Error("useNotifications must be used inside NotificationProvider.");
  return value;
}
