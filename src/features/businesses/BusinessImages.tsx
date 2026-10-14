import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function BusinessImages({
  imageUris,
  label,
  onAdd,
  onRemove,
  adding = false,
}: {
  imageUris: string[];
  label: string;
  onAdd?: () => void;
  onRemove?: (index: number) => void;
  adding?: boolean;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.images}>
        {imageUris.map((uri, index) => (
          <View key={`${uri}-${index}`} style={styles.imageWrap}>
            <ShowcaseImage uri={uri} label={`${label} picture ${index + 1}`} />
            {onRemove ? (
              <Pressable
                accessibilityLabel={`Remove ${label} picture ${index + 1}`}
                accessibilityRole="button"
                onPress={() => onRemove(index)}
                style={styles.remove}
              >
                <Ionicons name="close" color={colors.textOnPrimary} size={19} />
              </Pressable>
            ) : null}
          </View>
        ))}
        {imageUris.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="image-outline" color={colors.textMuted} size={25} />
            <Text style={styles.emptyText}>No pictures added</Text>
          </View>
        ) : null}
      </View>
      {onAdd && imageUris.length < 8 ? (
        <Pressable accessibilityRole="button" disabled={adding} onPress={onAdd} style={styles.add}>
          <Ionicons name="add-circle-outline" color={colors.primary} size={19} />
          <Text style={styles.addText}>{adding ? "Adding picture…" : "Add picture"}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ShowcaseImage({ uri, label }: { uri: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <View accessibilityLabel={`${label} unavailable`} style={styles.imageFallback}>
      <Ionicons name="image-outline" color={colors.textMuted} size={26} />
    </View>
  ) : (
    <Image accessibilityLabel={label} onError={() => setFailed(true)} source={{ uri }} style={styles.image} />
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  images: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  imageWrap: { width: 112, height: 112 },
  image: { width: "100%", height: "100%", borderRadius: radius.input, backgroundColor: colors.surfaceMuted },
  imageFallback: { width: "100%", height: "100%", borderRadius: radius.input, backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center" },
  remove: { position: "absolute", top: 4, right: 4, width: 32, height: 32, borderRadius: radius.pill, backgroundColor: colors.text, alignItems: "center", justifyContent: "center" },
  empty: { minHeight: 90, minWidth: 150, padding: spacing.md, gap: spacing.xs, borderRadius: radius.input, backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center" },
  emptyText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  add: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  addText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
});
