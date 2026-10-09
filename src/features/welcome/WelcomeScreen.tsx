import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandPaw } from "@/components/branding/BrandMark";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function WelcomeScreen() {
  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.markStage}>
          <View style={styles.halo} />
          <BrandPaw size={116} />
          <Text style={styles.markCaption}>GOOD CARE, HAPPY PAWS</Text>
        </View>

        <View style={styles.copy}>
          <Text style={styles.eyebrow}>A LITTLE MORE PEACE OF MIND</Text>
          <Text style={styles.title}>Good care starts with a good match.</Text>
          <Text style={styles.description}>
            Meet people who understand your pet&apos;s routine, personality, and
            favorite little things.
          </Text>
        </View>

        <View style={styles.footer}>
          <PrimaryButton
            label="Get started"
            onPress={() => router.replace("/choose-role")}
          />
          <Text style={styles.location}>
            Made for pet families around Metro Manila
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  markStage: {
    marginTop: spacing.xxxl,
    minHeight: 240,
    borderRadius: radius.modal,
    backgroundColor: colors.primarySoft,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.lg,
  },
  halo: {
    position: "absolute",
    width: 162,
    height: 162,
    borderRadius: 81,
    top: 22,
    backgroundColor: colors.secondary,
  },
  markCaption: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
  },
  copy: { marginTop: spacing.xxxl, gap: spacing.md },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 36,
    lineHeight: 41,
    letterSpacing: -1.4,
  },
  description: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  footer: { marginTop: "auto", paddingTop: spacing.xxxl, gap: spacing.md },
  location: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
  },
});
