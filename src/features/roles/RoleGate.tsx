import { Redirect, router } from "expo-router";
import type { PropsWithChildren } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import { RequireAuth } from "@/features/auth/RequireAuth";
import { useAuth } from "@/features/auth/AuthStore";
import { EmptyState } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import {
  hasCompleteOwnerProfile,
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { colors } from "@/styles/global";
import { hasOrganizationProviderProfile } from "@/features/sitters/model";

import { useRole, type AppRole } from "./RoleStore";
import { hasMarketplaceIntent, type MarketplaceIntent } from "./marketplaceIntent";
import { resolveRoleAccess } from "./roleAccess";

const roleLabels: Record<AppRole, string> = {
  owner: "pet owner",
  sitter: "pet sitter",
  "pet-business": "pet business owner",
  admin: "Admin",
};

export function RoleGate({
  forRole,
  intent,
  requireComplete = forRole !== "owner",
  children,
}: PropsWithChildren<{ forRole: AppRole; intent?: MarketplaceIntent; requireComplete?: boolean }>) {
  return <RequireAuth intent={intent}><ReadyRoleGate forRole={forRole} intent={intent} requireComplete={requireComplete}>{children}</ReadyRoleGate></RequireAuth>;
}

function ReadyRoleGate({
  forRole,
  intent,
  requireComplete,
  children,
}: PropsWithChildren<{ forRole: AppRole; intent?: MarketplaceIntent; requireComplete: boolean }>) {
  const { user } = useAuth();
  const { role, accountId, providerOperational, providerClassification, isReady, error: roleError, retryLoad: retryRole } = useRole();
  const {
    owner,
    sitter,
    business,
    isReady: profilesReady,
    error: profileError,
    retryLoad,
  } = useProfiles();
  const access = resolveRoleAccess({ userId: user?.id, accountId, role, forRole, isReady, error: roleError });
  if (access === "loading") {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (access === "error") return <View style={styles.loading}>
    <Text accessibilityRole="alert" style={styles.error}>{roleError ?? "Your account could not be verified. Please try again."}</Text>
    <Pressable accessibilityRole="button" onPress={() => { void retryRole(); }} style={styles.link}><Text style={styles.retry}>Try again</Text></Pressable>
  </View>;
  const continuingOwnerAction = forRole === "owner" && intent && hasMarketplaceIntent(intent);
  if (access === "choose-role") return <Redirect href={continuingOwnerAction ? { pathname: "/choose-role", params: intent } : "/choose-role"} />;
  if (access === "forbidden") return <ForbiddenState description={`This page requires a ${roleLabels[forRole]} account.`} />;
  if ((forRole === "sitter" || forRole === "pet-business") && !providerOperational)
    return <ForbiddenState description="Provider operations require completed onboarding, approval, verification, and activation." />;
  if (forRole === "admin") return children;
  if (!profilesReady && !profileError) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  if (profileError)
    return (
      <View style={styles.loading}>
        <Text accessibilityRole="alert" style={styles.error}>
          {profileError}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void retryLoad();
          }}
        >
          <Text style={styles.retry}>Try again</Text>
        </Pressable>
      </View>
    );
  if (forRole === "pet-business" && business && business.ownerAccountId !== accountId)
    return <ForbiddenState description="This business profile belongs to another account." />;
  if (
    forRole === "owner"
      ? requireComplete && !hasCompleteOwnerProfile(owner)
      : forRole === "sitter"
        ? providerClassification === "organization" ? !hasOrganizationProviderProfile(sitter) : !hasCompleteSitterProfile(sitter)
        : !hasCompleteBusinessProfile(business)
  )
    return <Redirect href={continuingOwnerAction ? { pathname: "/setup-profile", params: intent } : "/setup-profile"} />;
  return children;
}

function ForbiddenState({ description }: { description: string }) {
  return <Screen><View style={styles.forbidden}>
    <EmptyState icon="lock-closed-outline" title="Workspace access unavailable" description={description}
      actionLabel="Open Settings" onAction={() => router.replace("/settings")} />
    <Pressable accessibilityRole="button" onPress={() => router.replace("/")} style={styles.link}><Text style={styles.retry}>Browse Petsy</Text></Pressable>
  </View></Screen>;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  error: { color: colors.error },
  retry: { color: colors.primary },
  link: { minHeight: 44, justifyContent: "center" },
  forbidden: { flex: 1, justifyContent: "center", alignItems: "center", gap: 20 },
});
