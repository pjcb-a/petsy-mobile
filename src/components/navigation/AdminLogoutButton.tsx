import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet } from "react-native";

import { useFeedback } from "@/components/ui/FeedbackProvider";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { useAuth } from "@/features/auth/AuthStore";
import { colors, layout, radius, spacing } from "@/styles/global";

export function AdminLogoutButton() {
  const { signOut } = useAuth();
  const { showFeedback } = useFeedback();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/");
    } catch {
      showFeedback("Could not sign out. Please try again.", "error");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel="Log out"
      accessibilityState={{ disabled: signingOut, busy: signingOut }}
      disabled={signingOut}
      onPress={() => {
        void handleSignOut();
      }}
      style={styles.button}
    >
      <Ionicons
        name="log-out-outline"
        size={layout.iconSize}
        color={colors.primary}
      />
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    marginRight: spacing.xs,
    width: layout.minimumTouchTarget,
    height: layout.minimumTouchTarget,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
