import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function LandingHeroArt({ large }: { large: boolean }) {
  const float = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const floatingStyle = useAnimatedStyle(() => ({ transform: [{ translateY: float.get() }] }));

  useEffect(() => {
    if (!reduceMotion) float.set(withRepeat(withSequence(withTiming(-5, { duration: 1800 }), withTiming(0, { duration: 1800 })), -1));
    return () => cancelAnimation(float);
  }, [float, reduceMotion]);

  return <View style={[styles.art, large && styles.artLarge]}>
    <View style={[styles.sun, large && styles.sunLarge]} />
    <View style={styles.topLabel}><Ionicons name="sparkles" size={17} color={colors.warning} /><Text style={styles.topLabelText}>A GOOD DAY FOR PETS</Text></View>
    <Image source={require("../../../assets/branding/landing-dog.png")} resizeMode="contain" accessibilityLabel="Happy dog sitting with a raised paw" style={styles.dog} />
    <Animated.View style={[styles.badge, floatingStyle]}>
      <View style={styles.badgeIcon}><Ionicons name="location-outline" size={19} color={colors.primary} /></View>
      <View><Text style={styles.badgeTitle}>Around Naga</Text><Text style={styles.badgeDetail}>Care close to home</Text></View>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  art: { width: "100%", height: 340, maxWidth: 560, alignSelf: "center", overflow: "hidden", borderRadius: 32, backgroundColor: "#E7F2EF" },
  artLarge: { width: "100%", height: 520 },
  sun: { position: "absolute", width: 280, height: 280, right: -16, bottom: -44, borderRadius: radius.pill, backgroundColor: "#FBC75C" },
  sunLarge: { width: 410, height: 410, right: -52, bottom: -80 },
  topLabel: { position: "absolute", top: spacing.xl, left: spacing.xl, flexDirection: "row", alignItems: "center", gap: spacing.sm, zIndex: 1 },
  topLabelText: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 10, letterSpacing: 1.3 },
  dog: { position: "absolute", bottom: 0, width: "100%", height: "95%" },
  badge: { position: "absolute", left: spacing.lg, bottom: spacing.lg, flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, paddingRight: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface, shadowColor: colors.text, shadowOpacity: 0.12, shadowRadius: 12, elevation: 3 },
  badgeIcon: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: radius.input, backgroundColor: colors.primarySoft },
  badgeTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 12 },
  badgeDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 10 },
});
