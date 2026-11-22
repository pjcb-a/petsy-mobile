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
import { LoadingState } from "@/components/ui/LoadingState";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { Screen } from "@/components/ui/Screen";
import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import {
  hasCompleteOwnerProfile,
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { hasMarketplaceIntent, marketplaceDestination, validMarketplaceIntent } from "./marketplaceIntent";
import { useRole, type AppRole } from "./RoleStore";

export function RoleChoiceScreen() {
  const { returnTo, bookingSitterId, inquiryBusinessId } = useLocalSearchParams<{
    returnTo?: string;
    bookingSitterId?: string;
    inquiryBusinessId?: string;
  }>();
  const intent = validMarketplaceIntent({ bookingSitterId, inquiryBusinessId });
  const continuingAction = hasMarketplaceIntent(intent);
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
    if (choosing || !accountId || role) return;
    setChoosing(nextRole);
    try {
      await chooseRole(nextRole);
      if (nextRole === "owner" && continuingAction) {
        router.replace(hasCompleteOwnerProfile(owner)
          ? marketplaceDestination(intent)
          : { pathname: "/setup-profile", params: intent });
        return;
      }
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

  if (role && profilesReady) {
    if (continuingAction) {
      if (role !== "owner") return <Redirect href={{ pathname: "/settings", params: intent }} />;
      return <Redirect href={hasCompleteOwnerProfile(owner)
        ? marketplaceDestination(intent)
        : { pathname: "/setup-profile", params: intent }} />;
    }
    if (role === "owner") return <Redirect href={hasCompleteOwnerProfile(owner)
      ? (returnTo === "/sitters" ? "/sitters" : "/home")
      : returnTo === "/sitters" ? { pathname: "/setup-profile", params: { returnTo: "/sitters" } } : "/setup-profile"} />;
    if (role === "sitter") return <Redirect href={hasCompleteSitterProfile(sitter) ? "/sitters/home" : "/setup-profile"} />;
    return <Redirect href={hasCompleteBusinessProfile(business) && business?.ownerAccountId === accountId ? "/business/home" : "/setup-profile"} />;
  }

  return (
    <Screen>
      <BrandMark />
      <Text style={styles.eyebrow}>WELCOME TO PETSY</Text>
      <Text style={styles.title}>{continuingAction ? "Continue as a pet owner" : "How will you use Petsy?"}</Text>
      <Text style={styles.subtitle}>
        {continuingAction ? "Set up your pet owner workspace to finish this request. You can explore other workspaces later." : "Choose where to begin. You can add other workspaces to this account later."}
      </Text>
      {!isReady && <LoadingState label="Loading your account…" compact />}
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
        {!continuingAction ? <RoleCard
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
        /> : null}
        {!continuingAction ? <RoleCard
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
        /> : null}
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
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.card,
        selected && styles.selectedCard,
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
    </MotionPressable>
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
