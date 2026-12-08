import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useFeedback } from "@/components/ui/FeedbackProvider";
import { useBookings, type BookingPaymentInfo, type BookingStatus } from "@/features/bookings/BookingStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function BookingPaymentDetails({
  bookingId,
  status,
  isOwner,
  revision,
}: {
  bookingId: string;
  status: BookingStatus;
  isOwner: boolean;
  revision?: string;
}) {
  const { getBookingQuotes, getBookingPaymentInfo } = useBookings();
  const { showFeedback } = useFeedback();
  const [loaded, setLoaded] = useState<{ key: string; value: BookingPaymentInfo | null } | null>(null);
  const key = `${bookingId}:${status}:${revision ?? ""}:${isOwner}`;
  const details = loaded?.key === key ? loaded.value : null;

  useEffect(() => {
    let active = true;
    if (!isOwner || !["pending", "accepted", "completed"].includes(status)) return;
    void getBookingQuotes(bookingId).then(async (quotes) => {
      const latest = quotes.at(-1);
      if (latest?.responses?.at(-1)?.action !== "approved") return;
      const paymentInfo = await getBookingPaymentInfo(bookingId);
      if (active) setLoaded({ key, value: paymentInfo });
    }).catch(() => { if (active) setLoaded({ key, value: null }); });
    return () => { active = false; };
  }, [bookingId, getBookingPaymentInfo, getBookingQuotes, isOwner, key, status]);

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
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>Payment information</Text>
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
  </View>;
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
  heading: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 18 },
  subheading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15, marginTop: spacing.sm },
  method: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
  body: { color: colors.text, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  contact: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  copyRow: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  number: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15, flexShrink: 1 },
  copyButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
});
