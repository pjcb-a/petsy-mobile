import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function WelcomeScreen() {
  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.content}>
        <View style={styles.logoStage}>
          <Image
            source={require("../../../assets/branding/petsy-paw-foreground.png")}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="Petsy logo"
            accessible
          />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/choose-role")}
          style={({ pressed }) => [
            styles.button,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.buttonLabel}>Get started</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.primary,
  },
  content: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  logoStage: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: "100%",
    maxWidth: 300,
    aspectRatio: 1,
  },
  button: {
    width: "100%",
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.button,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xl,
  },
  buttonPressed: {
    backgroundColor: colors.primarySoft,
  },
  buttonLabel: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
});
