import { usePathname } from "expo-router";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAccountState } from "@/features/roles/useAccountState";
import { layout } from "@/styles/global";

import { AppTabBar } from "./AppTabBar";
import { navigationForPath } from "./navigationForPath";

export function WorkspaceNavigation() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { navigationMode } = useAccountState();
  const { width } = useWindowDimensions();

  if (!navigationMode) return null;
  if (navigationMode === "admin" && pathname.startsWith("/admin") && width >= 760) return null;
  const selected = navigationForPath(pathname, navigationMode);
  if (selected === undefined) return null;

  return <View pointerEvents="box-none" style={[styles.overlay, { bottom: insets.bottom }]}>
    <AppTabBar active={selected} mode={navigationMode} />
  </View>;
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    height: layout.floatingNavClearance,
  },
});
