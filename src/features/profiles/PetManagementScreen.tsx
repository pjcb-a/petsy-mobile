import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { LoadingState } from "@/components/ui/LoadingState";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { PetProfileCard } from "./PetProfileCard";
import { useProfiles, type PetProfile } from "./ProfileStore";

export function PetManagementScreen() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { showFeedback } = useFeedback();
  const { role, isReady: roleReady } = useRole();
  const { owner, isReady, error, retryLoad, saveOwner } = useProfiles();
  const [pendingDelete, setPendingDelete] = useState<{
    pet: PetProfile;
    index: number;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deletingRef = useRef(false);

  function closeDelete() {
    if (deletingRef.current) return;
    setPendingDelete(null);
    setDeleteError(null);
    if (error) void retryLoad();
  }

  async function confirmDelete() {
    if (deletingRef.current || !pendingDelete || !owner) return;
    if (owner.pets[pendingDelete.index] !== pendingDelete.pet) {
      setPendingDelete(null);
      setDeleteError("This pet profile changed. Please try again.");
      return;
    }
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError(null);
    const pets = owner.pets.filter((_, index) => index !== pendingDelete.index);
    try {
      await saveOwner({ ...owner, petCount: pets.length, pets });
      setPendingDelete(null);
      showFeedback("Pet removed from your profile.");
    } catch {
      setDeleteError("This pet could not be deleted. Please try again.");
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  if (!roleReady || (!isReady && !error))
    return (
      <View style={styles.loading}><LoadingState label="Loading pets…" /></View>
    );
  if (role !== "owner") return <Redirect href="/choose-role" />;
  if (!isReady && error)
    return (
      <View style={styles.loading}>
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void retryLoad();
          }}
        >
          <Text style={styles.editText}>Try again</Text>
        </Pressable>
      </View>
    );

  const pets = owner?.pets ?? [];
  const atLimit = pets.length >= 20;
  function addPet() {
    router.push(
      owner
        ? { pathname: "/setup-profile", params: { section: "add-pet" } }
        : "/setup-profile",
    );
  }

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.dismissTo("/settings")}
          style={styles.back}
        >
          <Ionicons name="arrow-back" color={colors.primary} size={19} />
          <Text style={styles.backText}>Settings</Text>
        </Pressable>
        <Text style={styles.eyebrow}>PET PROFILES</Text>
        <Text style={styles.title}>Manage pets</Text>
        <Text style={styles.subtitle}>
          Review and update the pets registered to your profile.
        </Text>
        {deleteError && !pendingDelete ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {deleteError}
          </Text>
        ) : null}
        {pets.length ? (
          <View style={styles.list}>
            {pets.map((pet, index) => (
              <PetProfileCard
                key={index}
                pet={pet}
                index={index}
                onDelete={() => {
                  setDeleteError(null);
                  setPendingDelete({ pet, index });
                }}
              />
            ))}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="paw-outline" color={colors.primary} size={30} />
            <Text style={styles.emptyTitle}>No pets added yet</Text>
            <Text style={styles.detail}>
              Add your first pet to keep their care details ready for a booking.
            </Text>
          </View>
        )}
        <MotionPressable
          accessibilityRole="button"
          accessibilityState={{ disabled: atLimit }}
          disabled={atLimit}
          onPress={addPet}
          style={[
            styles.addButton,
            atLimit && styles.disabled,
          ]}
        >
          <Ionicons name="add" color={colors.textOnPrimary} size={20} />
          <Text style={styles.addText}>
            {pets.length ? "Add pet" : "Add your first pet"}
          </Text>
        </MotionPressable>
        {atLimit ? (
          <Text style={styles.detail}>You can register up to 20 pets.</Text>
        ) : null}
      </ScrollView>
      <AppTabBar active="settings" mode="owner" />
      <Modal
        animationType="fade"
        onRequestClose={closeDelete}
        transparent
        visible={pendingDelete !== null}
      >
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text style={styles.dialogTitle}>
              Delete {pendingDelete?.pet.name || "this pet"}?
            </Text>
            <Text style={styles.dialogText}>
              This removes the pet from your profile. Existing booking requests
              and history keep the details saved when they were made.
            </Text>
            {deleteError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {deleteError}
              </Text>
            ) : null}
            <View style={styles.dialogActions}>
              <Pressable
                accessibilityRole="button"
                disabled={deleting}
                onPress={closeDelete}
                style={[styles.dialogButton, styles.keepButton]}
              >
                <Text style={styles.keepText}>Keep pet</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={deleting}
                onPress={() => {
                  void confirmDelete();
                }}
                style={[styles.dialogButton, styles.deleteButton]}
              >
                <Text style={styles.deleteText}>
                  {deleting ? "Deleting…" : "Delete pet"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  backText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
    marginTop: spacing.xl,
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 29,
    marginTop: spacing.sm,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.xs,
  },
  list: { gap: spacing.md, marginTop: spacing.xxl },
  detail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  editText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  emptyCard: {
    marginTop: spacing.xxl,
    padding: spacing.xl,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
  },
  addButton: {
    minHeight: 48,
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  addText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: 15,
  },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
  error: { color: colors.error, fontFamily: fontFamily.regular, fontSize: 13 },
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
  dialogTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
  },
  dialogText: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  dialogActions: { flexDirection: "row", gap: spacing.sm },
  dialogButton: {
    flex: 1,
    minHeight: layout.controlHeight,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.button,
    paddingHorizontal: spacing.sm,
  },
  keepButton: { borderWidth: 1, borderColor: colors.borderStrong },
  deleteButton: { backgroundColor: colors.error },
  keepText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  deleteText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
});
