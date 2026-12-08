import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { useNotifications, type AppNotification } from "./NotificationStore";

const titles: Record<AppNotification["kind"], string> = {
  booking_requested: "New care request",
  booking_quoted: "Quotation ready to review",
  booking_accepted: "Booking confirmed · View receipt",
  booking_declined: "Care request declined",
  booking_cancelled: "Care request cancelled",
  booking_completed: "Care marked complete",
  business_inquiry: "New customer inquiry",
  provider_application_update: "Provider application updated",
};

export function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const { role } = useRole();
  const { notifications, unreadCount, isReady, error, refresh, markRead, markAllRead } = useNotifications();
  const readyOnMount = useRef(isReady);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (readyOnMount.current) void refresh();
  }, [refresh]);

  async function readAll() {
    setActionError(null);
    try { await markAllRead(); }
    catch { setActionError("Notifications could not be marked read. Try again."); }
  }

  async function open(item: AppNotification) {
    setOpeningId(item.id);
    setActionError(null);
    try {
      if (!item.readAt) await markRead(item.id);
      if (item.kind === "provider_application_update") router.push("/settings");
      else if (item.kind === "business_inquiry") router.push("/stores");
      else if (item.kind === "booking_accepted") router.push({ pathname: "/bookings/receipt/[id]", params: { id: item.referenceId } });
      else if (item.kind === "booking_requested" || item.kind === "booking_cancelled" || item.kind === "booking_completed")
        router.push("/sitters/inbox");
      else router.push({ pathname: "/bookings/status/[id]", params: { id: item.referenceId } });
      onClose();
    } catch {
      setActionError("Notification could not be opened. Try again.");
    } finally {
      setOpeningId(null);
    }
  }

  if (!role) return null;
  return <View style={styles.fill}>
    <View style={styles.header}>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>YOUR UPDATES</Text>
        <Text style={styles.title}>Notifications</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close notifications" onPress={onClose} style={styles.close}>
        <Ionicons name="close" size={layout.iconSize} color={colors.primary} />
      </Pressable>
    </View>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {unreadCount > 0 ? <Pressable accessibilityRole="button" onPress={() => { void readAll(); }} style={styles.readAll}><Text style={styles.readAllText}>Mark all as read</Text></Pressable> : null}
      {error ? <View style={styles.errorCard}>
        <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        <PrimaryButton label="Try again" onPress={() => { void refresh(); }} />
      </View> : null}
      {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
      {!isReady && !error ? <LoadingState compact label="Loading notifications…" /> : null}
      {isReady && notifications.length === 0 && !error ? <EmptyState icon="notifications-outline" title="No notifications yet" description="Booking and inquiry updates will appear here." /> : null}
      <View style={styles.list}>
        {notifications.map((item) => <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={`${titles[item.kind]}, ${item.readAt ? "read" : "unread"}`}
          disabled={openingId === item.id}
          onPress={() => { void open(item); }}
          style={[styles.item, !item.readAt && styles.unread]}
        >
          <View style={styles.itemText}>
            <Text style={styles.itemTitle}>{titles[item.kind]}</Text>
            <Text style={styles.date}>{new Date(item.createdAt).toLocaleString()}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </Pressable>)}
      </View>
      <View style={styles.refresh}><PrimaryButton label="Refresh notifications" onPress={() => { void refresh(); }} /></View>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flex: 1 },
  content: { padding: spacing.xl, paddingBottom: spacing.xxl },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.xl, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  heading: { flex: 1, gap: spacing.xs },
  close: { width: layout.minimumTouchTarget, height: layout.minimumTouchTarget, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28 },
  list: { gap: spacing.md },
  item: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  unread: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  itemText: { flex: 1, gap: spacing.xs },
  itemTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  date: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  errorCard: { gap: spacing.md, marginBottom: spacing.md },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
  readAll: { alignSelf: "flex-start", minHeight: layout.minimumTouchTarget, justifyContent: "center" },
  readAllText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  refresh: { marginTop: spacing.lg },
});
