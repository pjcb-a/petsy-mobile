import Ionicons from "@expo/vector-icons/Ionicons";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { formatPeso, type Sitter } from "./model";

export function SitterCard({ sitter }: { sitter: Sitter }) {
  const startingService = sitter.services.reduce((lowest, service) => service.price < lowest.price ? service : lowest);

  return (
    <Link href={{ pathname: "/sitters/[id]", params: { id: sitter.id } }} asChild>
      <Pressable accessibilityLabel={`View profile for ${sitter.name}`} accessibilityRole="button" style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <View style={styles.topRow}>
          <View style={styles.avatar}>
            <Text style={styles.initials}>{sitter.initials}</Text>
            <Ionicons color={colors.text} name="paw" size={13} style={styles.paw} />
          </View>
          <View style={styles.identity}>
            <Text numberOfLines={1} style={styles.name}>{sitter.name}</Text>
            <View style={styles.locationRow}><Ionicons color={colors.textMuted} name="location-outline" size={14} /><Text numberOfLines={1} style={styles.location}>{sitter.area}, {sitter.city}</Text></View>
          </View>
          <Ionicons color={colors.primary} name="arrow-forward" size={19} />
        </View>

        <Text numberOfLines={2} style={styles.experience}>{sitter.experience}</Text>

        <View style={styles.tags}>
          <View style={styles.tag}><Text style={styles.tagText}>Up to {sitter.maxPets} pets</Text></View>
          <View style={styles.tag}><Text style={styles.tagText}>Up to {sitter.longStayNights} nights</Text></View>
        </View>

        <View style={styles.footer}>
          <Text numberOfLines={1} style={styles.services}>{sitter.petTypes.join(" · ")} · {sitter.experienceYears} years caring</Text>
          <View style={styles.priceBlock}>
            <Text style={styles.from}>FROM</Text>
            <Text style={styles.price}>{formatPeso(startingService.price)}<Text style={styles.unit}>/{startingService.unit}</Text></Text>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  pressed: { opacity: 0.75 },
  topRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { width: 54, height: 54, borderRadius: 17, borderWidth: 1.5, borderColor: colors.text, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  initials: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  paw: { position: "absolute", right: 3, bottom: 2 },
  identity: { flex: 1, minWidth: 0, gap: 4 },
  name: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 17 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  location: { flex: 1, color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  experience: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  tagText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11 },
  footer: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  services: { flex: 1, color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 11, lineHeight: 16 },
  priceBlock: { alignItems: "flex-end", gap: 1 },
  from: { color: colors.textMuted, fontFamily: fontFamily.extrabold, fontSize: 9, letterSpacing: 0.8 },
  price: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  unit: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 11 },
});
