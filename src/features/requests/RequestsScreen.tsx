import Ionicons from "@expo/vector-icons/Ionicons";
import { Link, router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import {
  colors,
  fontFamily,
  fontSize,
  layout,
  radius,
  spacing,
} from "@/styles/global";

import type { CareRequestDraft } from "./RequestStore";
import { useRequestStore } from "./RequestStore";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function readableDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${MONTHS[month - 1] ?? ""} ${day}, ${year}`;
}

type DraftCardProps = {
  draft: CareRequestDraft;
  expanded: boolean;
  confirmingDelete: boolean;
  deleting: boolean;
  onToggle: () => void;
  onStartDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function DraftCard({
  draft,
  expanded,
  confirmingDelete,
  deleting,
  onToggle,
  onStartDelete,
  onCancelDelete,
  onDelete,
}: DraftCardProps) {
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityLabel={`${expanded ? "Hide" : "Show"} details for ${draft.sitterName} care request`}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={styles.cardHeader}
      >
        <View style={styles.cardIcon}>
          <Ionicons name="paw" size={22} color={colors.primary} />
        </View>
        <View style={styles.cardHeaderCopy}>
          <Text numberOfLines={1} style={styles.sitterName}>
            {draft.sitterName}
          </Text>
          <Text style={styles.cardService}>{draft.serviceName}</Text>
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color={colors.textMuted}
        />
      </Pressable>
      <View style={styles.cardMeta}>
        <View style={styles.draftBadge}>
          <Text style={styles.draftBadgeText}>DRAFT</Text>
        </View>
        <Text style={styles.cardDates}>
          {readableDate(draft.startDate)} – {readableDate(draft.endDate)}
        </Text>
      </View>

      {expanded && (
        <View style={styles.expanded}>
          <View style={styles.divider} />
          <DetailRow
            label="Pets"
            value={`${draft.petCount} ${draft.petCount === 1 ? "pet" : "pets"}`}
          />
          <DetailRow label="Start" value={readableDate(draft.startDate)} />
          <DetailRow label="End" value={readableDate(draft.endDate)} />
          {draft.timePreference ? (
            <DetailRow label="Preferred time" value={draft.timePreference} />
          ) : null}
          <DetailRow
            label="Introduction"
            value={
              draft.introPreferred
                ? "Meet-and-greet preferred"
                : "No preference"
            }
          />
          <View style={styles.longDetail}>
            <Text style={styles.detailLabel}>Pet details</Text>
            <Text style={styles.longValue}>{draft.petDetails}</Text>
          </View>
          {draft.careNotes ? (
            <View style={styles.longDetail}>
              <Text style={styles.detailLabel}>Care notes</Text>
              <Text style={styles.longValue}>{draft.careNotes}</Text>
            </View>
          ) : null}
          <Text style={styles.notSent}>
            Saved on this device. This request has not been sent.
          </Text>
          <View style={styles.actions}>
            <Link
              href={{
                pathname: "/sitters/[id]",
                params: { id: draft.sitterId },
              }}
              asChild
            >
              <Pressable
                accessibilityRole="button"
                style={styles.profileButton}
              >
                <Text style={styles.profileButtonText}>View sitter</Text>
              </Pressable>
            </Link>
            {!confirmingDelete && (
              <Pressable
                accessibilityLabel="Delete request draft"
                accessibilityRole="button"
                onPress={onStartDelete}
                style={styles.deleteTrigger}
              >
                <Ionicons name="trash-outline" size={18} color={colors.error} />
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            )}
          </View>
          {confirmingDelete && (
            <View style={styles.deleteConfirm}>
              <Text style={styles.confirmText}>
                Delete this draft from your device?
              </Text>
              <View style={styles.confirmActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={deleting}
                  onPress={onCancelDelete}
                  style={styles.cancelButton}
                >
                  <Text style={styles.cancelText}>Keep draft</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={deleting}
                  onPress={onDelete}
                  style={styles.confirmButton}
                >
                  <Text style={styles.confirmButtonText}>
                    {deleting ? "Deleting…" : "Delete draft"}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

export function RequestsScreen() {
  const { drafts, isReady, storageError, deleteDraft, retryLoad } =
    useRequestStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null,
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete(id: string) {
    setDeletingId(id);
    setDeleteError(null);
    try {
      await deleteDraft(id);
      setExpandedId((current) => (current === id ? null : current));
      setConfirmingDeleteId(null);
    } catch {
      setDeleteError("This draft could not be deleted. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={isReady ? drafts : []}
        extraData={{ expandedId, confirmingDeleteId, deletingId, deleteError }}
        keyExtractor={(draft) => draft.id}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.eyebrow}>YOUR CARE PLANS </Text>
            <Text style={styles.title}>Saved requests</Text>
            <Text style={styles.subtitle}>
              Keep your pets’ care details together while you plan the next
              step.
            </Text>
            {isReady && drafts.length > 0 && (
              <Text style={styles.count}>
                {drafts.length} saved {drafts.length === 1 ? "draft" : "drafts"}
              </Text>
            )}
            {deleteError && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {deleteError}
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          storageError ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name="alert-circle-outline"
                size={30}
                color={colors.error}
              />
              <Text style={styles.emptyTitle}>Could not load requests</Text>
              <Text style={styles.emptyText}>{storageError}</Text>
              <PrimaryButton
                label="Try again"
                onPress={() => {
                  void retryLoad();
                }}
              />
            </View>
          ) : !isReady ? (
            <ActivityIndicator
              accessibilityLabel="Loading saved requests"
              color={colors.primary}
              style={styles.loading}
            />
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="document-text-outline"
                  size={30}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>No requests saved yet</Text>
              <Text style={styles.emptyText}>
                Find a sitter and save the care details you want to discuss.
              </Text>
              <PrimaryButton
                label="Find a sitter"
                onPress={() => router.push("/sitters")}
              />
            </View>
          )
        }
        renderItem={({ item }) => (
          <DraftCard
            draft={item}
            expanded={expandedId === item.id}
            confirmingDelete={confirmingDeleteId === item.id}
            deleting={deletingId === item.id}
            onToggle={() => {
              setExpandedId((current) =>
                current === item.id ? null : item.id,
              );
              setConfirmingDeleteId(null);
              setDeleteError(null);
            }}
            onStartDelete={() => setConfirmingDeleteId(item.id)}
            onCancelDelete={() => setConfirmingDeleteId(null)}
            onDelete={() => {
              void handleDelete(item.id);
            }}
          />
        )}
      />
      <AppTabBar active="requests" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  header: { gap: spacing.sm, marginBottom: spacing.xl },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.xs,
    letterSpacing: 1,
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.title,
    lineHeight: 34,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
    lineHeight: 24,
  },
  count: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
    marginTop: spacing.md,
  },
  separator: { height: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.lg,
  },
  cardHeader: {
    minHeight: layout.minimumTouchTarget,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  sitterName: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.body,
  },
  cardService: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
  },
  cardMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  draftBadge: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  draftBadgeText: {
    color: colors.warning,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.xs,
  },
  cardDates: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
  },
  expanded: { gap: spacing.md, marginTop: spacing.lg },
  divider: { height: 1, backgroundColor: colors.border },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  detailLabel: {
    flexShrink: 0,
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
  },
  detailValue: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.sm,
    textAlign: "right",
  },
  longDetail: { gap: spacing.xs },
  longValue: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  notSent: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    lineHeight: 18,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    padding: spacing.md,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
  },
  profileButton: {
    minHeight: layout.minimumTouchTarget,
    justifyContent: "center",
  },
  profileButtonText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  deleteTrigger: {
    minHeight: layout.minimumTouchTarget,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  deleteText: {
    color: colors.error,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  deleteConfirm: {
    backgroundColor: colors.errorSoft,
    borderRadius: radius.input,
    padding: spacing.md,
    gap: spacing.md,
  },
  confirmText: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  confirmActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.md,
  },
  cancelButton: {
    minHeight: layout.minimumTouchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  cancelText: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  confirmButton: {
    minHeight: layout.minimumTouchTarget,
    justifyContent: "center",
    backgroundColor: colors.error,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
  },
  confirmButtonText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.md,
    alignItems: "flex-start",
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.lg,
  },
  emptyText: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  loading: { marginTop: spacing.xl },
});
