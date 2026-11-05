import type { PropsWithChildren } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useAuth } from "@/features/auth/AuthStore";
import { colors } from "@/styles/global";

import { useRole } from "./RoleStore";

export function BrowseGate({ children }: PropsWithChildren) {
  const { isReady: authReady } = useAuth();
  const { isReady: roleReady } = useRole();
  if (!authReady || !roleReady) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  return children;
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background } });
