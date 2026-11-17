import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { useAvailability } from "@/features/availability/AvailabilityStore";
import { useAuth } from "@/features/auth/AuthStore";
import { useBookings } from "@/features/bookings/BookingStore";
import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import { useBusinessReviews } from "@/features/businesses/BusinessReviewsStore";
import {
  hasCompleteOwnerProfile,
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { useRole, type AppRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";

import { OwnerProfileSettings } from "./OwnerProfileSettings";
import { resetLocalData } from "./resetLocalData";

export function SettingsScreen() {
  const { signOut } = useAuth();
  const { role, accountId, isReady, error, chooseRole, finishReset } = useRole();
  const [switching, setSwitching] = useState<AppRole | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const resetInFlight = useRef(false);
  const { retryLoad: retryBookings, waitForIdle: waitForBookings } =
    useBookings();
  const { retryLoad: retryReviews } = useBusinessReviews();
  const { retryLoad: retryAvailability } = useAvailability();
  const {
    owner,
    sitter,
    business,
    isReady: profilesReady,
    error: profilesError,
    retryLoad: retryProfiles,
  } = useProfiles();

  async function switchRole(nextRole: AppRole) {
    if (role === nextRole || switching) return;
    setSwitching(nextRole);
    try {
      await chooseRole(nextRole);
      router.replace(
        nextRole === "owner"
          ? hasCompleteOwnerProfile(owner)
            ? "/home"
            : "/setup-profile"
          : nextRole === "sitter"
            ? hasCompleteSitterProfile(sitter)
              ? "/sitters/home"
              : "/setup-profile"
            : hasCompleteBusinessProfile(business) &&
                business?.ownerAccountId === accountId
              ? "/business/home"
              : "/setup-profile",
      );
    } catch {
      // RoleStore displays the write error and keeps the current role.
    } finally {
      setSwitching(null);
    }
  }

  async function resetSavedData() {
    if (resetInFlight.current || resetting || !accountId) return;
    resetInFlight.current = true;
    setResetting(true);
    setResetError(null);
    try {
      await waitForBookings();
      await resetLocalData(accountId);
      await Promise.allSettled([
        retryProfiles(),
        retryBookings(),
        retryReviews(),
        retryAvailability(),
      ]);
      setResetComplete(true);
      setConfirmingReset(false);
      finishReset();
    } catch {
      setResetError("Your saved data could not be reset. Please try again.");
    } finally {
      resetInFlight.current = false;
      setResetting(false);
    }
  }

  async function leaveAccount() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      router.replace("/sign-in");
    } catch {
      setSignOutError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  if (!isReady || (!profilesReady && !profilesError && !confirmingReset))
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  if (profilesError && !confirmingReset)
    return (
      <View style={styles.loading}>
        <Text accessibilityRole="alert" style={styles.error}>
          {profilesError}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void retryProfiles();
          }}
        >
          <Text style={styles.retry}>Try again</Text>
        </Pressable>
      </View>
    );
  if (!role) return <Redirect href={resetComplete ? "/" : "/choose-role"} />;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>PREFERENCES</Text>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>
          Choose the space that fits what you need today.
        </Text>

        <Text style={styles.sectionTitle}>Your role</Text>
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <RoleRow
          title="Pet owner"
          detail="Browse sitters and track bookings"
          icon="heart-outline"
          selected={role === "owner"}
          busy={switching === "owner"}
          disabled={switching !== null}
          onPress={() => {
            void switchRole("owner");
          }}
        />
        <RoleRow
          title="Pet sitter"
          detail={`Requests and calendar for ${sitter?.name ?? "your sitter profile"}`}
          icon="paw-outline"
          selected={role === "sitter"}
          busy={switching === "sitter"}
          disabled={switching !== null}
          onPress={() => {
            void switchRole("sitter");
          }}
        />
        <RoleRow
          title="Pet-business owner"
          detail={`Business profile for ${business?.name ?? "your establishment"}`}
          icon="storefront-outline"
          selected={role === "pet-business"}
          busy={switching === "pet-business"}
          disabled={switching !== null}
          onPress={() => {
            void switchRole("pet-business");
          }}
        />

        {role === "owner" ? (
          <OwnerProfileSettings profile={owner} />
        ) : role === "sitter" ? (
          <>
            <Text style={styles.sectionTitle}>Your profile</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/setup-profile")}
              style={styles.infoRow}
            >
              <Ionicons
                name="person-outline"
                color={colors.primary}
                size={23}
              />
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>
                  Edit sitter details and availability
                </Text>
                <Text style={styles.rowDetail}>{sitter?.name}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                color={colors.primary}
                size={20}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/sitters/calendar")}
              style={styles.infoRow}
            >
              <Ionicons
                name="calendar-outline"
                color={colors.primary}
                size={23}
              />
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>
                  Manage available dates and times
                </Text>
                <Text style={styles.rowDetail}>
                  Set the times owners can request
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                color={colors.primary}
                size={20}
              />
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Your business</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/setup-profile")}
              style={styles.infoRow}
            >
              <Ionicons
                name="storefront-outline"
                color={colors.primary}
                size={23}
              />
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>
                  Edit establishment, location, services, and pictures
                </Text>
                <Text style={styles.rowDetail}>{business?.name}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                color={colors.primary}
                size={20}
              />
            </Pressable>
          </>
        )}

        <Text style={styles.sectionTitle}>Your data</Text>
        <InfoRow
          icon="phone-portrait-outline"
          title={isBackendConfigured ? "Account and device data" : "Stored on this device"}
          detail={isBackendConfigured
            ? "Owner and pet details, private pet photos, sitter listings and calendars, bookings, sitter ratings, business listings and pictures, and business reviews sync with your account."
            : "Profiles, reviews, ratings, requests, and availability are saved on this device."}
        />
        {isBackendConfigured ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: signingOut }}
            disabled={signingOut}
            onPress={() => { void leaveAccount(); }}
            style={[styles.infoRow3, signingOut && styles.disabled]}
          >
            <Ionicons name="log-out-outline" color={colors.error} size={23} />
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitleLogoutAccount}>{signingOut ? "Signing out…" : "Sign out"}</Text>
            </View>
          </Pressable>
        ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !accountId || resetting }}
          disabled={!accountId || resetting}
          onPress={() => {
            if (!accountId || resetting) return;
            setResetError(null);
            setConfirmingReset(true);
          }}
          style={[styles.infoRow3, (!accountId || resetting) && styles.disabled]}
        >
          <Ionicons name="refresh-outline" color={colors.error} size={23} />
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitleLogoutAccount}>
              Delete saved data and start over
            </Text>
            <Text style={styles.rowDetail}>Return to the welcome screen</Text>
          </View>
        </Pressable>
        )}
        {signOutError ? <Text accessibilityRole="alert" style={styles.error}>{signOutError}</Text> : null}
      </ScrollView>
      <AppTabBar active="settings" mode={role} />
      {!isBackendConfigured ? <Modal
        animationType="fade"
        onRequestClose={() => {
          if (!resetting) setConfirmingReset(false);
        }}
        transparent
        visible={confirmingReset}
      >
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text style={styles.dialogTitle}>Reset saved data?</Text>
            <Text style={styles.dialogDescription}>
              Your saved profiles, booking requests, reviews, and sitter
              availability on this device will be cleared. You will return to
              the welcome screen.
            </Text>
            {resetError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {resetError}
              </Text>
            ) : null}
            <View style={styles.dialogActions}>
              <Pressable
                accessibilityRole="button"
                disabled={resetting}
                onPress={() => setConfirmingReset(false)}
                style={[styles.dialogButton, styles.keepButton]}
              >
                <Text style={styles.keepText}>Go back</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={resetting}
                onPress={() => {
                  void resetSavedData();
                }}
                style={[styles.dialogButton, styles.resetButton]}
              >
                <Text style={styles.resetText}>
                  {resetting ? "Resetting…" : "Reset data"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal> : null}
    </SafeAreaView>
  );
}

function RoleRow({
  title,
  detail,
  icon,
  selected,
  busy,
  disabled,
  onPress,
}: {
  title: string;
  detail: string;
  icon: "heart-outline" | "paw-outline" | "storefront-outline";
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.roleRow,
        selected && styles.selectedRow,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} color={colors.primary} size={24} />
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
      {busy ? (
        <ActivityIndicator color={colors.primary} />
      ) : selected ? (
        <Ionicons name="checkmark-circle" color={colors.primary} size={22} />
      ) : (
        <Ionicons name="chevron-forward" color={colors.textMuted} size={20} />
      )}
    </Pressable>
  );
}

function InfoRow({
  icon,
  title,
  detail,
}: {
  icon: "phone-portrait-outline";
  title: string;
  detail: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} color={colors.primary} size={23} />
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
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
    gap: spacing.sm,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29 },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
    marginTop: spacing.xxxl,
    marginBottom: spacing.sm,
  },
  roleRow: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  selectedRow: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: { opacity: 0.5 },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  infoRow3: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.errorSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  rowCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  rowTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  rowTitleLogoutAccount: {
    color: colors.error,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  rowDetail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  retry: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
    marginTop: spacing.md,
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
  dialogTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
  },
  dialogDescription: {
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
  resetButton: { backgroundColor: colors.error },
  keepText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  resetText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
});
