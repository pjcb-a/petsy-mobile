import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useFeedback } from "@/components/ui/FeedbackProvider";
import { useBookings, type BookingPaymentInfo, type BookingStatus } from "@/features/bookings/BookingStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function BookingPaymentDetails({
  bookingId,
  status,
  isOwner,
  revision,
  quoteId,
  showPopupAfterApproval = false,
  onPopupDismiss,
}: {
  bookingId: string;
  status: BookingStatus;
  isOwner: boolean;
  revision?: string;
  quoteId?: string;
  showPopupAfterApproval?: boolean;
  onPopupDismiss?: () => void;
}) {
  const { getBookingQuotes, getBookingPaymentInfo } = useBookings();
  const { showFeedback } = useFeedback();
  const [loaded, setLoaded] = useState<{ key: string; value: BookingPaymentInfo | null } | null>(null);
  const key = `${bookingId}:${status}:${revision ?? ""}:${isOwner}:${quoteId ?? "latest"}`;
  const details = loaded?.key === key ? loaded.value : null;

  useEffect(() => {
    let active = true;
    if (!isOwner || !["pending", "accepted", "completed"].includes(status)) return;
    void getBookingQuotes(bookingId).then(async (quotes) => {
      const latest = quotes.at(-1);
      if (quoteId && latest?.id !== quoteId) return;
      if (latest?.responses?.at(-1)?.action !== "approved") return;
      const paymentInfo = await getBookingPaymentInfo(bookingId);
      if (active) setLoaded({ key, value: paymentInfo });
    }).catch(() => { if (active) setLoaded({ key, value: null }); });
    return () => { active = false; };
  }, [bookingId, getBookingPaymentInfo, getBookingQuotes, isOwner, key, quoteId, showPopupAfterApproval, status]);

  async function copy(value: string, label: string) {
    try {
      const copied = await Clipboard.setStringAsync(value);
      if (!copied) throw new Error("Clipboard unavailable");
      showFeedback(`${label} copied.`);
    } catch {
      showFeedback("Could not copy. Please select and copy the number.");
    }
  }

  if (!details) return null;
  const { paymentInfo } = details;
  const paymentInstructions = () => <>
    <Text style={styles.body}>{paymentInfo.depositInstruction}</Text>
    <Text style={styles.body}>{paymentInfo.finalBalanceInstruction}</Text>
    <Text style={styles.subheading}>Send your payment to:</Text>
    <Text style={styles.method}>{paymentInfo.bankName}</Text>
    <CopyRow label="Account Number" value={paymentInfo.bankAccountNumber}
      onCopy={() => { void copy(paymentInfo.bankAccountNumber, "Account number"); }} />
    <Text style={styles.body}>{paymentInfo.bankAccountName}</Text>
    <Text style={styles.method}>GCash</Text>
    <CopyRow label="Phone Number" value={paymentInfo.gcashNumber}
      onCopy={() => { void copy(paymentInfo.gcashNumber, "GCash number"); }} />
    <Text style={styles.body}>{paymentInfo.gcashAccountName}</Text>
    <Text style={styles.body}>Thank you for your booking! Kindly send your proof of payment to:</Text>
    {details.contactEmail ? <Text selectable style={styles.contact}>{details.contactEmail}</Text> : null}
    {details.facebookUrl ? <Text selectable style={styles.contact}>{details.providerName} Facebook page: {details.facebookUrl}</Text> : null}
    <Text style={styles.body}>once processed.</Text>
  </>;
  const closePopup = () => onPopupDismiss?.();
  return <>
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>Payment information</Text>
      {paymentInstructions()}
    </View>
    <Modal
      animationType="fade"
      transparent
      visible={showPopupAfterApproval}
      onRequestClose={closePopup}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text accessibilityRole="header" style={styles.heading}>Payment information</Text>
          <ScrollView contentContainerStyle={styles.modalContent}>
            {paymentInstructions()}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={closePopup} style={styles.modalClose}>
            <Text style={styles.modalCloseText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  </>;
}

function CopyRow({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return <View style={styles.copyRow}>
    {label ? <Text style={styles.body}>{label}: </Text> : null}
    <Text selectable style={styles.number}>{value}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`Copy ${label || "GCash number"}`}
      hitSlop={8} onPress={onCopy} style={styles.copyButton}>
      <Ionicons name="copy-outline" size={18} color={colors.primary} />
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, padding: spacing.lg, marginTop: spacing.xl, borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  modalBackdrop: { flex: 1, justifyContent: "center", alignItems: "center", padding: spacing.lg,
    backgroundColor: "rgba(0, 0, 0, 0.55)" },
  modalCard: { width: "100%", maxHeight: "90%", gap: spacing.md, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  modalContent: { gap: spacing.sm, paddingBottom: spacing.xs },
  modalClose: { minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.button,
    backgroundColor: colors.primary, paddingHorizontal: spacing.lg },
  modalCloseText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 14 },
  heading: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 18 },
  subheading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15, marginTop: spacing.sm },
  method: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  body: { color: colors.text, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  contact: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  copyRow: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  number: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15, flexShrink: 1 },
  copyButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
});
