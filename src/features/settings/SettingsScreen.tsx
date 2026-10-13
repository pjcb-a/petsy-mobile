import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import {
  hasCompleteOwnerProfile,
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { useRole, type AppRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { OwnerProfileSettings } from "./OwnerProfileSettings";

export function SettingsScreen() {
  const { role, isReady, error, chooseRole } = useRole();
  const [switching, setSwitching] = useState<AppRole | null>(null);
  const {
    owner,
    sitter,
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
          : hasCompleteSitterProfile(sitter)
            ? "/sitters/home"
            : "/setup-profile",
      );
    } catch {
      // RoleStore displays the write error and keeps the current role.
    } finally {
      setSwitching(null);
    }
  }

  if (!isReady || (!profilesReady && !profilesError))
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  if (profilesError)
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
  if (!role) return <Redirect href="/choose-role" />;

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

        {role === "owner" ? (
          <OwnerProfileSettings profile={owner} />
        ) : (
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
              <Ionicons name="calendar-outline" color={colors.primary} size={23} />
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Manage available dates and times</Text>
                <Text style={styles.rowDetail}>Set the times owners can request</Text>
              </View>
              <Ionicons name="chevron-forward" color={colors.primary} size={20} />
            </Pressable>
          </>
        )}

        <Text style={styles.sectionTitle}>Account and safety</Text>
        <InfoRow
          icon="shield-checkmark-outline"
          title="Verification"
          detail="Identity checks are not connected yet. Arrange a meet-and-greet before a booking."
        />
        <InfoRow
          icon="chatbubble-outline"
          title="Messaging"
          detail="In-app chat is planned. Booking requests include the owner's saved email."
        />
        <Text style={styles.sectionTitle}>Your data</Text>
        <InfoRow
          icon="phone-portrait-outline"
          title="Stored on this device"
          detail="Profiles, ratings, requests, and availability are saved locally. They do not sync to another device yet."
        />
        <Text style={styles.sectionTitle}>Login</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/choose-role")}
          style={styles.infoRow2}
        >
          <Ionicons name="shuffle" color={colors.primary} size={23} />
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitleSwitchAccount}>Switch account</Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/")}
          style={styles.infoRow3}
        >
          <Ionicons name="log-out-outline" color={colors.error} size={23} />
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitleLogoutAccount}>Log out</Text>
          </View>
        </Pressable>
      </ScrollView>
      <AppTabBar active="settings" mode={role} />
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
  icon: "heart-outline" | "paw-outline";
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
  icon:
    | "shield-checkmark-outline"
    | "chatbubble-outline"
    | "phone-portrait-outline";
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
  infoRow2: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.primarySoft,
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
  rowTitleSwitchAccount: {
    color: colors.primary,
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
});
