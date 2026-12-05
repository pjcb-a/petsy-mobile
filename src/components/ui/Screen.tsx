import type { PropsWithChildren } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { colors, layout, spacing } from "@/styles/global";

import { MotionReveal } from "./MotionReveal";

export function Screen({ children, bottomNavigation = false }: PropsWithChildren<{ bottomNavigation?: boolean }>) {
  const edges = useScreenSafeAreaEdges();
  return (
    <SafeAreaView edges={edges} style={styles.safeArea}>
      <MotionReveal style={styles.fill}>
      <ScrollView
        contentContainerStyle={[styles.content, bottomNavigation && styles.withBottomNavigation]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      </MotionReveal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  withBottomNavigation: { paddingBottom: layout.floatingNavClearance },
});
