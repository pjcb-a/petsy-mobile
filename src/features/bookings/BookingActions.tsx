import { useState } from "react";
import { ActivityIndicator, Modal, StyleSheet, Text, View } from "react-native";

import { useFeedback } from "@/components/ui/FeedbackProvider";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { useBookings, type Booking } from "./BookingStore";
import { isBackendConfigured } from "@/lib/backendConfig";

export function BookingActions({ booking }: { booking: Booking }) {
  const { cancelBooking, deleteDraft } = useBookings();
  const { showFeedback } = useFeedback();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canCancel =
    booking.status === "pending" || booking.status === "accepted";
  const isDraft = booking.status === "draft";
  const actionLabel = isDraft ? "Delete draft" : "Cancel booking";

  function close() {
    if (busy) return;
    setConfirming(false);
    setError(null);
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (isDraft) await deleteDraft(booking.id);
      else await cancelBooking(booking.id);
      setConfirming(false);
      showFeedback(isDraft ? "Draft deleted." : "Booking cancelled.");
    } catch {
      setError(
        isDraft
          ? "The draft could not be deleted. Please try again."
          : "The booking could not be cancelled. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!canCancel && !isDraft) return null;

  return (
    <View>
      <MotionPressable
        accessibilityLabel={`${actionLabel} with ${booking.sitterName}`}
        accessibilityRole="button"
        onPress={() => setConfirming(true)}
        style={styles.actionButton}
      >
        <Text style={styles.actionText}>{actionLabel}</Text>
      </MotionPressable>

      <Modal
        animationType="fade"
        onRequestClose={close}
        transparent
        visible={confirming}
      >
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text style={styles.title}>
              {isDraft ? "Delete this draft?" : "Cancel this booking?"}
            </Text>
            <Text style={styles.description}>
              {isDraft
                ? "This permanently removes the saved draft from this device. It cannot be undone."
                : isBackendConfigured
                  ? "The sitter will see this cancellation in their account. The booking record will remain visible."
                  : booking.status === "accepted"
                  ? "The request will be marked cancelled and its dates will no longer be booked. The record will remain visible to you and the sitter on this device."
                  : "The request will be marked cancelled. The sitter will no longer be able to accept it, and the record will remain visible on this device."}
            </Text>
            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <View style={styles.dialogActions}>
              <MotionPressable
                accessibilityRole="button"
                disabled={busy}
                onPress={close}
                style={[styles.dialogButton, styles.keepButton]}
              >
                <Text style={styles.keepText}>Go back</Text>
              </MotionPressable>
              <MotionPressable
                accessibilityRole="button"
                accessibilityState={{ busy, disabled: busy }}
                disabled={busy}
                onPress={() => {
                  void confirm();
                }}
                style={[styles.dialogButton, styles.confirmButton]}
              >
                {busy ? <ActivityIndicator color={colors.textOnPrimary} size="small" /> : null}
                <Text style={styles.confirmText}>
                  {busy ? "Saving…" : actionLabel}
                </Text>
              </MotionPressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    minHeight: layout.minimumTouchTarget,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    borderRadius: radius.button,
    backgroundColor: colors.errorSoft,
  },
  actionText: {
    color: colors.error,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(34, 35, 32, 0.48)",
    padding: spacing.xl,
  },
  dialog: {
    width: "100%",
    maxWidth: 420,
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.modal,
    backgroundColor: colors.surface,
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
  },
  description: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  dialogActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  dialogButton: {
    flex: 1,
    minHeight: layout.controlHeight,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.button,
    paddingHorizontal: spacing.sm,
  },
  keepButton: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  confirmButton: {
    backgroundColor: colors.error,
    flexDirection: "row",
    gap: spacing.xs,
  },
  keepText: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  confirmText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
    textAlign: "center",
  },
});
