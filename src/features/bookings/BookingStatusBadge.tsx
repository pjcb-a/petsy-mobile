import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

import type { BookingStatus } from "./BookingStore";

export function statusLabel(status: BookingStatus): string {
  return status === "draft" ? "Saved draft" : status === "pending" ? "Pending response" : status === "accepted" ? "Accepted" : "Declined";
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <View style={[styles.badge, status === "accepted" ? styles.accepted : status === "declined" ? styles.declined : status === "draft" ? styles.draft : styles.pending]}>
      <Text style={[styles.label, status === "accepted" ? styles.acceptedText : status === "declined" ? styles.declinedText : status === "draft" ? styles.draftText : styles.pendingText]}>{statusLabel(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  pending: { backgroundColor: colors.warningSoft },
  accepted: { backgroundColor: colors.successSoft },
  declined: { backgroundColor: colors.errorSoft },
  draft: { backgroundColor: colors.surfaceMuted },
  label: { fontFamily: fontFamily.bold, fontSize: 11 },
  pendingText: { color: colors.warning },
  acceptedText: { color: colors.success },
  declinedText: { color: colors.error },
  draftText: { color: colors.textMuted },
});
