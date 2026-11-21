import Ionicons from "@expo/vector-icons/Ionicons";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeInDown, FadeOutUp, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

type FeedbackKind = "success" | "error" | "info";
type Notice = { id: number; message: string; kind: FeedbackKind };
type FeedbackContextValue = { showFeedback: (message: string, kind?: FeedbackKind) => void };

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: PropsWithChildren) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const nextId = useRef(0);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const dismiss = useCallback(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = null;
    setNotice(null);
  }, []);

  const showFeedback = useCallback((message: string, kind: FeedbackKind = "success") => {
    if (timeout.current) clearTimeout(timeout.current);
    setNotice({ id: ++nextId.current, message, kind });
    timeout.current = setTimeout(() => setNotice(null), kind === "error" ? 6500 : 4500);
  }, []);

  useEffect(() => () => { if (timeout.current) clearTimeout(timeout.current); }, []);
  const value = useMemo(() => ({ showFeedback }), [showFeedback]);

  return <FeedbackContext.Provider value={value}>
    {children}
    <View pointerEvents="box-none" style={[styles.overlay, { top: insets.top + spacing.sm }]}>
      {notice ? <FeedbackToast key={notice.id} notice={notice} onDismiss={dismiss} /> : null}
    </View>
  </FeedbackContext.Provider>;
}

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error("useFeedback must be used within FeedbackProvider");
  return context;
}

function FeedbackToast({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  const swipe = Gesture.Pan()
    .activeOffsetX([-24, 24])
    .failOffsetY([-12, 12])
    .runOnJS(true)
    .onEnd((event) => { if (Math.abs(event.translationX) > 64) onDismiss(); });
  const icon = notice.kind === "success" ? "checkmark-circle" : notice.kind === "error" ? "alert-circle" : "information-circle";
  const tint = notice.kind === "success" ? colors.success : notice.kind === "error" ? colors.error : colors.primary;

  return <GestureDetector gesture={swipe}>
    <Animated.View entering={FadeInDown.duration(280).reduceMotion(ReduceMotion.System)} exiting={FadeOutUp.duration(180).reduceMotion(ReduceMotion.System)} style={[styles.toast, notice.kind === "error" && styles.errorToast]}>
      <Ionicons name={icon} size={25} color={tint} />
      <Text accessibilityRole="alert" style={styles.message}>{notice.message}</Text>
      <Pressable accessibilityLabel="Dismiss message" accessibilityRole="button" hitSlop={12} onPress={onDismiss} style={styles.close}>
        <Ionicons name="close" size={19} color={colors.textMuted} />
      </Pressable>
    </Animated.View>
  </GestureDetector>;
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", left: spacing.md, right: spacing.md, zIndex: 100, alignItems: "center" },
  toast: { width: "100%", maxWidth: 520, minHeight: 58, flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, shadowColor: colors.text, shadowOpacity: 0.14, shadowRadius: 14, elevation: 9 },
  errorToast: { borderColor: colors.errorSoft },
  message: { flex: 1, color: colors.text, fontFamily: fontFamily.bold, fontSize: 13, lineHeight: 18 },
  close: { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
});
