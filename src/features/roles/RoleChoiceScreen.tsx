import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { BrandMark } from "@/components/branding/BrandMark";
import { Screen } from "@/components/ui/Screen";
import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import {
  hasCompleteOwnerProfile,
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";
import { useAuth } from "@/features/auth/AuthStore";
import { isBackendRequested } from "@/lib/backendConfig";

import { useRole, type AppRole } from "./RoleStore";

export function RoleChoiceScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { user, isReady: authReady } = useAuth();
  const { role, accountId, isReady, error, chooseRole, retryLoad } = useRole();
  const {
    owner,
    sitter,
    business,
    isReady: profilesReady,
    error: profilesError,
    retryLoad: retryProfiles,
  } = useProfiles();
  const [choosing, setChoosing] = useState<AppRole | null>(null);

  async function handleChoose(nextRole: AppRole) {
    if (choosing || !accountId) return;
    setChoosing(nextRole);
    try {
      await chooseRole(nextRole);
      if (nextRole === "owner" && returnTo === "/sitters") {
        if (hasCompleteOwnerProfile(owner)) router.replace("/sitters");
        else router.replace({ pathname: "/setup-profile", params: { returnTo: "/sitters" } });
        return;
      }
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
      // RoleStore displays the save error and keeps this screen open.
    } finally {
      setChoosing(null);
    }
  }

  if (isBackendRequested && authReady && !user) return <Redirect href="/sign-in" />;

  return (
    <Screen>
      <BrandMark />
      <Text style={styles.eyebrow}>WELCOME TO PETSY</Text>
      <Text style={styles.title}>How will you use Petsy today?</Text>
      <Text style={styles.subtitle}>
        You can switch between these spaces in Settings.
      </Text>
      {!isReady && (
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      )}
      {error && (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void retryLoad();
            }}
          >
            <Text style={styles.retry}>Try loading again</Text>
          </Pressable>
        </View>
      )}
      {profilesError && (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {profilesError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void retryProfiles();
            }}
          >
            <Text style={styles.retry}>Try loading profiles again</Text>
          </Pressable>
        </View>
      )}
      <View style={styles.options}>
        <RoleCard
          icon="heart-outline"
          title="I'm a pet owner"
          detail="Find a sitter and plan care for your pets."
          selected={role === "owner"}
          disabled={
            !isReady || !profilesReady || !accountId || choosing !== null
          }
          busy={choosing === "owner"}
          onPress={() => {
            void handleChoose("owner");
          }}
        />
        <RoleCard
          icon="paw-outline"
          title="I'm a pet sitter"
          detail="See booking requests and manage your calendar."
          selected={role === "sitter"}
          disabled={
            !isReady || !profilesReady || !accountId || choosing !== null
          }
          busy={choosing === "sitter"}
          onPress={() => {
            void handleChoose("sitter");
          }}
        />
        <RoleCard
          icon="storefront-outline"
          title="I'm a pet-business owner"
          detail="Showcase your business, services, and pictures."
          selected={role === "pet-business"}
          disabled={
            !isReady || !profilesReady || !accountId || choosing !== null
          }
          busy={choosing === "pet-business"}
          onPress={() => {
            void handleChoose("pet-business");
          }}
        />
      </View>
    </Screen>
  );
}

function RoleCard({
  icon,
  title,
  detail,
  selected,
  disabled,
  busy,
  onPress,
}: {
  icon: "heart-outline" | "paw-outline" | "storefront-outline";
  title: string;
  detail: string;
  selected: boolean;
  disabled: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.selectedCard,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.icon}>
        <Ionicons name={icon} color={colors.primary} size={28} />
      </View>
      <View style={styles.cardCopy}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardDetail}>{detail}</Text>
      </View>
      {busy ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Ionicons name="arrow-forward" color={colors.primary} size={20} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
    marginTop: spacing.massive,
  },

  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 32,
    lineHeight: 38,
    marginTop: spacing.sm,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  loading: { marginTop: spacing.xxl },
  options: { gap: spacing.md, marginTop: spacing.xxxl },
  card: {
    minHeight: 116,
    width: "100%",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  selectedCard: { borderColor: colors.primary },
  pressed: { opacity: 0.76 },
  icon: {
    width: 52,
    height: 52,
    borderRadius: radius.card,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  cardCopy: { flex: 1, gap: spacing.xs },
  cardTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 17,
  },
  cardDetail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  errorBox: {
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.input,
    backgroundColor: colors.errorSoft,
    gap: spacing.sm,
  },
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  retry: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
});
