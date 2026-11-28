import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { LoadingState } from "@/components/ui/LoadingState";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { useRole } from "@/features/roles/RoleStore";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { apiRequest } from "@/lib/api";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { useBusinessDirectory } from "./BusinessDirectoryStore";
import type { BusinessInquiry } from "./inquiryModel";
import { useBusinesses } from "./useBusinesses";

export function BusinessInquiryFormScreen({ businessId }: { businessId: string | undefined }) {
  const business = useBusinesses().find((item) => item.id === businessId);
  const { showFeedback } = useFeedback();
  const { accountId } = useRole();
  const { isReady, error: directoryError, retryLoad } = useBusinessDirectory();
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const selectedServiceId = business?.services.some((service) => service.id === serviceId)
    ? serviceId!
    : business?.services[0]?.id ?? "";
  const back = () => router.dismissTo(business ? { pathname: "/stores/[id]", params: { id: business.id } } : "/stores");

  async function send() {
    if (!business || busyRef.current) return;
    if (!selectedServiceId || message.trim().length < 10 || message.trim().length > 1000) {
      setError("Choose a service and write a message of 10–1000 characters.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await apiRequest<{ inquiry: BusinessInquiry }>(`/v1/businesses/${encodeURIComponent(business.id)}/inquiries`, {
        method: "POST",
        body: JSON.stringify({ serviceId: selectedServiceId, message: message.trim() }),
      });
      showFeedback("Inquiry sent. The business can reply to your profile email.");
      router.replace("/inquiries");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your inquiry could not be sent. Please try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (!business && !isReady) return <Screen><LoadingState label="Loading business services…" /></Screen>;
  if (!business) return <Screen>
    <Text style={styles.title}>Business unavailable</Text>
    {directoryError ? <Text accessibilityRole="alert" style={styles.error}>{directoryError}</Text> : null}
    <PrimaryButton label={directoryError ? "Try again" : "Browse businesses"} onPress={() => { if (directoryError) void retryLoad(); else router.dismissTo("/stores"); }} />
  </Screen>;
  if (business.ownerAccountId === accountId) return <Screen>
    <Text style={styles.title}>This is your business</Text>
    <Text style={styles.body}>You cannot send an inquiry to your own listing.</Text>
    <PrimaryButton label="Back to business" onPress={back} />
  </Screen>;

  return <Screen>
    <Pressable accessibilityRole="button" onPress={back} style={styles.back}><Ionicons name="arrow-back" color={colors.primary} size={19} /><Text style={styles.backText}>Business details</Text></Pressable>
    <Text style={styles.eyebrow}>BUSINESS INQUIRY</Text>
    <ProfileImage uri={business.logoUri} name={business.name} kind="business" size={56} />
    <Text style={styles.title}>Ask {business.name}</Text>
    <Text style={styles.body}>Choose a service and tell the business what you need. They can reply using the email in your pet owner profile.</Text>
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Service</Text>
      {business.services.map((service) => <Pressable key={service.id} accessibilityRole="radio" accessibilityState={{ selected: selectedServiceId === service.id, disabled: busy }} disabled={busy} onPress={() => { setServiceId(service.id); setError(null); }} style={[styles.service, selectedServiceId === service.id && styles.serviceSelected]}><Ionicons name={selectedServiceId === service.id ? "radio-button-on" : "radio-button-off"} color={colors.primary} size={22} /><Text style={styles.serviceName}>{service.name}</Text></Pressable>)}
      <Text style={styles.sectionTitle}>Your message</Text>
      <TextInput accessibilityLabel="Inquiry message" value={message} onChangeText={(value) => { setMessage(value); setError(null); }} editable={!busy} multiline maxLength={1000} placeholder="Tell the business what service you need and any useful details." placeholderTextColor={colors.textMuted} textAlignVertical="top" style={styles.input} />
      <Text style={styles.body}>{message.length}/1000 characters</Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <PrimaryButton label={busy ? "Sending inquiry…" : "Send inquiry"} busy={busy} onPress={() => { void send(); }} />
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.lg },
  backText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28, marginTop: spacing.sm, marginBottom: spacing.md },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  card: { gap: spacing.md, marginTop: spacing.xl, padding: spacing.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  service: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input },
  serviceSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  serviceName: { flex: 1, color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  input: { minHeight: 120, padding: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, color: colors.text, fontFamily: fontFamily.regular },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
});
