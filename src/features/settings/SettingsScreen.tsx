import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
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

import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { useAuth } from "@/features/auth/AuthStore";
import { hasCompleteSitterProfile, useProfiles } from "@/features/profiles/ProfileStore";
import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import { useRole } from "@/features/roles/RoleStore";
import { hasMarketplaceIntent, validMarketplaceIntent } from "@/features/roles/marketplaceIntent";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { OwnerProfileSettings } from "./OwnerProfileSettings";

export function SettingsScreen() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { bookingSitterId, inquiryBusinessId } = useLocalSearchParams<{
    bookingSitterId?: string;
    inquiryBusinessId?: string;
  }>();
  const intent = validMarketplaceIntent({ bookingSitterId, inquiryBusinessId });
  const { signOut } = useAuth();
  const { role, restricted, providerOperational, isReady, error, retryLoad: refreshAccount } = useRole();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const {
    owner,
    sitter,
    business,
    isReady: profilesReady,
    error: profilesError,
    retryLoad: retryProfiles,
  } = useProfiles();

  async function leaveAccount() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      router.replace("/");
    } catch {
      setSignOutError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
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
  if (!role || restricted) return <Redirect href="/choose-role" />;

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>PREFERENCES</Text>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>{hasMarketplaceIntent(intent) && role !== "owner" ? "Care requests require a separate Pet Owner account." : "Manage your profile and account."}</Text>

        <Text style={styles.sectionTitle}>Account role</Text>
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <View style={[styles.roleRow, styles.selectedRow]}>
          <Ionicons name={role === "owner" ? "heart-outline" : role === "sitter" ? "paw-outline" : role === "admin" ? "shield-outline" : "storefront-outline"} color={colors.primary} size={24} />
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>{role === "owner" ? "Pet owner" : role === "sitter" ? "Pet sitter" : role === "admin" ? "Admin" : "Pet business"}</Text>
            <Text style={styles.rowDetail}>This is your assigned account role.</Text>
          </View>
          <Ionicons name="checkmark-circle" color={colors.primary} size={22} />
        </View>
        {(role === "sitter" || role === "pet-business") && !providerOperational
          ? <View><Text style={styles.subtitle}>{role === "sitter"
              ? "Pet Sitter workspace access begins after Admin approves your application."
              : "Provider operations are unavailable until your application, verification, and activation are complete."}</Text>
            <Pressable accessibilityRole="link" onPress={() => router.push("/providers/application" as import("expo-router").Href)} style={styles.infoRow}><Text style={styles.retry}>View provider application</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => { void refreshAccount(); }} style={styles.infoRow}><Text style={styles.retry}>Refresh account status</Text></Pressable>
          </View>
          : null}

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
                  {hasCompleteSitterProfile(sitter) ? "Edit sitter details and availability" : "Complete your sitter profile"}
                </Text>
                <Text style={styles.rowDetail}>{sitter?.name}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                color={colors.primary}
                size={20}
              />
            </Pressable>
            {providerOperational && hasCompleteSitterProfile(sitter) ? <Pressable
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
            </Pressable> : null}
          </>
        ) : role === "pet-business" ? (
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
                  {hasCompleteBusinessProfile(business) ? "Edit establishment, location, services, and pictures" : "Complete your business profile"}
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
        ) : <Pressable accessibilityRole="link" onPress={() => router.push("/admin" as import("expo-router").Href)} style={styles.infoRow}><Text style={styles.retry}>Open Admin workspace</Text></Pressable>}

        <Text style={styles.sectionTitle}>Your data</Text>
        <InfoRow
          icon="phone-portrait-outline"
          title="Account data"
          detail="Your profile, listings, bookings, and reviews are saved to your account."
        />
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
        {signOutError ? <Text accessibilityRole="alert" style={styles.error}>{signOutError}</Text> : null}
      </ScrollView>
    </SafeAreaView>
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
});
