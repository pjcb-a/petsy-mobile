import { Redirect } from "expo-router";
import type { PropsWithChildren } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import {
  hasCompleteOwnerProfile,
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { colors } from "@/styles/global";
import { useAuth } from "@/features/auth/AuthStore";
import { isBackendRequested } from "@/lib/backendConfig";

import { useRole, type AppRole } from "./RoleStore";

export function RoleGate({
  forRole,
  children,
}: PropsWithChildren<{ forRole: AppRole }>) {
  const { role, accountId, isReady } = useRole();
  const { user, isReady: authReady } = useAuth();
  const {
    owner,
    sitter,
    business,
    isReady: profilesReady,
    error: profileError,
    retryLoad,
  } = useProfiles();
  if (!authReady || !isReady || (!profilesReady && !profileError)) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (isBackendRequested && !user) return <Redirect href="/sign-in" />;
  if (role !== forRole) {
    return (
      <Redirect
        href={
          role === null
            ? "/choose-role"
            : role === "owner"
              ? "/home"
              : role === "sitter"
                ? "/sitters/home"
                : "/business/home"
        }
      />
    );
  }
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
  if (
    forRole === "owner"
      ? !hasCompleteOwnerProfile(owner)
      : forRole === "sitter"
        ? !hasCompleteSitterProfile(sitter)
        : !hasCompleteBusinessProfile(business) ||
          business?.ownerAccountId !== accountId
  )
    return <Redirect href="/setup-profile" />;
  return children;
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
});
