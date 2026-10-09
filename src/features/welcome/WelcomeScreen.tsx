import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandMark } from "@/components/branding/BrandMark";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function WelcomeScreen() {
  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <BrandMark />

        <View style={styles.artCard}>
          <View style={styles.sun} />
          <Image
            accessibilityLabel="A cheerful dog and cat sitting together"
            resizeMode="contain"
            source={require("../../../assets/branding/petsy-hero.png")}
            style={styles.art}
          />
          <View style={styles.pawBadge}>
            <Ionicons color={colors.text} name="heart" size={17} />
          </View>
        </View>

        <View style={styles.copy}>
          <Text style={styles.eyebrow}>A LITTLE MORE PEACE OF MIND</Text>
          <Text style={styles.title}>Good care starts with a good match.</Text>
          <Text style={styles.description}>
            Meet people who understand your pet&apos;s routine, personality, and favorite little things.
          </Text>
        </View>

        <View style={styles.footer}>
          <PrimaryButton label="Get started" onPress={() => router.replace("/home")} />
          <Text style={styles.location}>Made for pet families around Metro Manila</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  artCard: {
    marginTop: spacing.xxxl,
    minHeight: 285,
    borderRadius: radius.modal,
    borderWidth: 2,
    borderColor: colors.text,
    backgroundColor: colors.primarySoft,
    overflow: "hidden",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  sun: { position: "absolute", width: 240, height: 240, borderRadius: 120, top: 20, backgroundColor: colors.secondary },
  art: { width: "92%", height: 272 },
  pawBadge: { position: "absolute", top: 16, right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.text, alignItems: "center", justifyContent: "center" },
  copy: { marginTop: spacing.xxxl, gap: spacing.md },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1.1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 36, lineHeight: 41, letterSpacing: -1.4 },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 24 },
  footer: { marginTop: "auto", paddingTop: spacing.xxxl, gap: spacing.md },
  location: { color: colors.textMuted, fontFamily: fontFamily.regular, textAlign: "center", fontSize: 12, lineHeight: 18 },
});
