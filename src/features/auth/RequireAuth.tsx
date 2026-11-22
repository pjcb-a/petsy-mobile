import { Redirect, useLocalSearchParams, usePathname } from "expo-router";
import type { PropsWithChildren } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { validMarketplaceIntent, type MarketplaceIntent } from "@/features/roles/marketplaceIntent";
import { colors } from "@/styles/global";

import { safeAuthReturnTo } from "./authDestination";
import { useAuth } from "./AuthStore";

export function RequireAuth({ children, intent }: PropsWithChildren<{ intent?: MarketplaceIntent }>) {
  const { user, isReady } = useAuth();
  const pathname = usePathname();
  const params = useLocalSearchParams<MarketplaceIntent>();

  if (!isReady) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  if (!user) {
    const returnTo = safeAuthReturnTo(pathname);
    const action = validMarketplaceIntent({ ...params, ...intent });
    return <Redirect href={{ pathname: "/sign-in", params: { ...(returnTo ? { returnTo } : {}), ...action } }} />;
  }
  return children;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
});
