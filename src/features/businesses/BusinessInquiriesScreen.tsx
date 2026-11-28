import Ionicons from "@expo/vector-icons/Ionicons";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { AppTabBar } from "@/components/navigation/AppTabBar";
import { useNotifications } from "@/features/notifications/NotificationStore";
import { apiRequest } from "@/lib/api";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import type { BusinessInquiry } from "./inquiryModel";

export function BusinessInquiriesScreen({ mode }: { mode: "owner" | "business" }) {
  const [inquiries, setInquiries] = useState<BusinessInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { markBusinessInquiriesRead, noteInquiryHandled, refresh: refreshNotifications } = useNotifications();
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const path = mode === "owner" ? "/v1/me/owner/inquiries" : "/v1/me/business/inquiries";
      const result = await apiRequest<{ inquiries: BusinessInquiry[] }>(path);
      setInquiries(result.inquiries);
      if (mode === "business") {
        try { await markBusinessInquiriesRead(result.inquiries.map((inquiry) => inquiry.id)); }
        catch { setError("Inquiries loaded, but their notifications could not be marked read. Try again."); }
        void refreshNotifications();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Inquiries could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [mode, markBusinessInquiriesRead, refreshNotifications]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const markHandled = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const result = await apiRequest<{ id: string; handledAt: string; pendingCount: number }>(`/v1/me/business/inquiries/${id}/handled`, { method: "PUT" });
      setInquiries((current) => current.map((item) => item.id === id ? { ...item, handledAt: result.handledAt } : item));
      noteInquiryHandled(result.pendingCount);
      void refreshNotifications();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Inquiry could not be marked handled. Try again.");
    } finally {
      setBusyId(null);
    }
  };

  return <View style={styles.fill}><Screen>
    <Pressable accessibilityRole="button" onPress={() => router.dismissTo(mode === "owner" ? "/home" : "/business/home")} style={styles.back}><Ionicons name="arrow-back" color={colors.primary} size={19} /><Text style={styles.backText}>{mode === "owner" ? "Home" : "Business home"}</Text></Pressable>
    <Text style={styles.eyebrow}>{mode === "owner" ? "YOUR REQUESTS" : "PET BUSINESS"}</Text>
    <Text style={styles.title}>{mode === "owner" ? "Business inquiries" : "Customer inquiries"}</Text>
    <Text style={styles.body}>{mode === "owner" ? "Messages you sent to pet businesses. They can reply using your profile email." : "Messages from pet owners. Reply using the email shown with each inquiry."}</Text>
    <View style={styles.section}>
      {loading && inquiries.length === 0 ? <LoadingState compact label="Loading inquiries…" /> : null}
      {error ? <View style={styles.errorCard}><Text accessibilityRole="alert" style={styles.error}>{error}</Text><PrimaryButton label="Try again" onPress={() => { void load(); }} /></View> : null}
      {!loading && !error && inquiries.length === 0 ? <EmptyState icon="chatbubble-outline" title="No inquiries yet" description={mode === "owner" ? "Ask a business about a service to start here." : "Customer inquiries will appear here after they send one."} /> : null}
      {inquiries.map((inquiry) => <View key={inquiry.id} style={styles.card}>
        <Text style={styles.cardTitle}>{mode === "owner" ? inquiry.businessName : inquiry.senderName}</Text>
        <Text style={styles.service}>{inquiry.serviceName}</Text>
        <Text style={styles.message}>{inquiry.message}</Text>
        <Text style={styles.meta}>{new Date(inquiry.createdAt).toLocaleString()}</Text>
        {mode === "business" ? <Text style={styles.meta}>{inquiry.handledAt ? "Handled" : "Pending"}</Text> : null}
        {mode === "business" && inquiry.senderEmail ? <>
          <Text selectable style={styles.email}>{inquiry.senderEmail}</Text>
          <Pressable accessibilityRole="button" onPress={() => { void Linking.openURL(`mailto:${inquiry.senderEmail}?subject=${encodeURIComponent(`Re: ${inquiry.serviceName} inquiry`)}`).catch(() => setError("No email app is available. You can copy the customer's email above.")); }} style={styles.link}><Ionicons name="mail-outline" color={colors.primary} size={18} /><Text style={styles.linkText}>Reply by email</Text></Pressable>
        </> : null}
        {mode === "business" && !inquiry.handledAt ? <Pressable accessibilityRole="button" accessibilityLabel="Mark inquiry handled" disabled={busyId === inquiry.id} onPress={() => { void markHandled(inquiry.id); }} style={styles.link}><Ionicons name="checkmark-circle-outline" color={colors.primary} size={18} /><Text style={styles.linkText}>{busyId === inquiry.id ? "Saving…" : "Mark handled"}</Text></Pressable> : null}
        {mode === "owner" ? <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/stores/[id]", params: { id: inquiry.businessId } })} style={styles.link}><Text style={styles.linkText}>View business</Text><Ionicons name="arrow-forward" color={colors.primary} size={16} /></Pressable> : null}
      </View>)}
      {inquiries.length > 0 ? <Pressable accessibilityRole="button" onPress={() => { void load(); }} style={styles.refresh}><Ionicons name="refresh" color={colors.primary} size={17} /><Text style={styles.linkText}>{loading ? "Refreshing…" : "Refresh inquiries"}</Text></Pressable> : null}
      {mode === "business" ? <View style={styles.clearance} /> : null}
    </View>
  </Screen>{mode === "business" ? <AppTabBar active="requests" mode="pet-business" /> : null}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clearance: { height: layout.floatingNavClearance },
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.lg },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28, marginTop: spacing.sm, marginBottom: spacing.md },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  section: { gap: spacing.md, marginTop: spacing.xl },
  errorCard: { gap: spacing.md },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
  card: { gap: spacing.sm, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  cardTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  service: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  message: { color: colors.text, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  meta: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  email: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  link: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  linkText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  refresh: { minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
