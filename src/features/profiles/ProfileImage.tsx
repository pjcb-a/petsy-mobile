import Ionicons from "@expo/vector-icons/Ionicons";
import { Image as BundledImage } from "expo-image";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

type ImageKind = "sitter" | "business";

function LoadedImage({ uri, label, kind, size }: { uri: string; label: string; kind: ImageKind; size: number }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : (
    <Image
      accessibilityLabel={label}
      onError={() => setFailed(true)}
      resizeMode={kind === "business" ? "contain" : "cover"}
      source={{ uri }}
      style={[styles.image, { width: size, height: size }]}
    />
  );
}

export function ProfileImage({ uri, name, kind, size = 54, fallbackSource }: {
  uri?: string | null;
  name: string;
  kind: ImageKind;
  size?: number;
  fallbackSource?: number;
}) {
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
  return (
    <View accessibilityLabel={`${name} ${kind === "business" ? "business logo" : "profile picture"}`}
      style={[styles.frame, { width: size, height: size, borderRadius: kind === "business" ? radius.input : Math.round(size / 3) }]}>
      {kind === "business"
        ? <Ionicons name="storefront-outline" size={Math.round(size * 0.36)} color={colors.primary} />
        : <><Text style={[styles.initials, { fontSize: Math.round(size * 0.3) }]}>{initials || "?"}</Text>
          <Ionicons name="paw" size={Math.round(size * 0.2)} color={colors.text} style={styles.paw} /></>}
      {uri ? <LoadedImage key={uri} uri={uri} label={`${name} ${kind === "business" ? "business logo" : "profile picture"}`} kind={kind} size={size} /> : null}
      {!uri && fallbackSource ? <BundledImage source={fallbackSource} alt={`${name} logo`} contentFit="contain"
        style={[styles.image, { width: size, height: size }]} /> : null}
    </View>
  );
}

export function ProfileImageField({ label, uri, name, kind, picking, disabled, onPick, onRemove }: {
  label: string;
  uri?: string | null;
  name: string;
  kind: ImageKind;
  picking: boolean;
  disabled: boolean;
  onPick: () => void;
  onRemove: () => void;
}) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label} (optional)</Text>
    <ProfileImage uri={uri} name={name || (kind === "business" ? "Business" : "Sitter")} kind={kind} size={112} />
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${uri ? "Change" : "Add"} ${label.toLowerCase()}`}
        disabled={disabled || picking} onPress={onPick} style={styles.action}>
        <Ionicons name="image-outline" size={20} color={colors.primary} />
        <Text style={styles.actionText}>{picking ? "Adding image…" : uri ? "Change image" : "Add image"}</Text>
      </Pressable>
      {uri ? <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${label.toLowerCase()}`}
        disabled={disabled || picking} onPress={onRemove} style={styles.action}>
        <Text style={styles.actionText}>Remove image</Text>
      </Pressable> : null}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  image: { position: "absolute", top: 0, left: 0, backgroundColor: colors.secondary },
  initials: { color: colors.text, fontFamily: fontFamily.extrabold },
  paw: { position: "absolute", right: 3, bottom: 2 },
  field: { gap: spacing.sm },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  action: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  actionText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
});
