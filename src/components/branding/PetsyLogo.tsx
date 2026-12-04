import { Image } from "expo-image";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { colors, fontFamily, spacing } from "@/styles/global";

const logoSources = {
  primary: require("../../../assets/branding/Petsy_Logo.webp"),
  inverse: require("../../../assets/branding/Petsy_Logo_White.webp"),
  branded: require("../../../assets/branding/Petsy_Logo_Bg.webp"),
} as const;

export type PetsyLogoVariant = keyof typeof logoSources;

type PetsyLogoProps = {
  variant?: PetsyLogoVariant;
  size?: number;
  width?: number;
  height?: number;
  showWordmark?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function PetsyLogo({
  variant = "primary",
  size = 34,
  width,
  height,
  showWordmark = false,
  style,
  accessibilityLabel = "Petsy logo",
}: PetsyLogoProps) {
  const imageWidth = width ?? height ?? size;
  const imageHeight = height ?? width ?? size;
  const markSize = Math.min(imageWidth, imageHeight);

  return (
    <View accessible accessibilityLabel={accessibilityLabel} accessibilityRole="image" style={[styles.row, style]}>
      <Image
        accessible={false}
        alt=""
        contentFit="contain"
        source={logoSources[variant]}
        style={{ width: imageWidth, height: imageHeight }}
      />
      {showWordmark ? (
        <Text
          numberOfLines={1}
          style={[styles.wordmark, markSize < 34 && styles.compactWordmark, variant === "inverse" && styles.inverseWordmark]}
        >
          petsy
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  wordmark: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 24,
    letterSpacing: -1.2,
  },
  compactWordmark: { fontSize: 21 },
  inverseWordmark: { color: colors.textOnPrimary },
});
