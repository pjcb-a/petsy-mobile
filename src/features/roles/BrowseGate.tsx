import { Redirect } from "expo-router";
import type { PropsWithChildren } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useAuth } from "@/features/auth/AuthStore";
import { isBackendRequested } from "@/lib/backendConfig";
import { colors } from "@/styles/global";

import { RoleGate } from "./RoleGate";
import { useRole } from "./RoleStore";

export function BrowseGate({ children }: PropsWithChildren) {
  const { user, isReady: authReady } = useAuth();
  const { role, isReady: roleReady } = useRole();
  if (!authReady || !roleReady) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  if (isBackendRequested ? !user : role === null) return children;
  if (role === "owner") return <RoleGate forRole="owner">{children}</RoleGate>;
  return <Redirect href={role === "sitter" ? "/sitters/home" : role === "pet-business" ? "/business/home" : "/choose-role"} />;
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background } });
