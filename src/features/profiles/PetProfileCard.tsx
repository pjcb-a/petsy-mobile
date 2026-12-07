import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Image, StyleSheet, Text, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { MotionReveal } from "@/components/ui/MotionReveal";
import { readableDate } from "@/features/availability/dates";
import { petSizeCategoryForWeight } from "./petWeight";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { petAgeRange } from "./petAge";
import { combinedPetNotes } from "./petNotes";
import type { PetProfile } from "./ProfileStore";

export function PetProfileCard({
  pet,
  index,
  onDelete,
}: {
  pet: PetProfile;
  index: number;
  onDelete: () => void;
}) {
  const name = pet.name || `Pet ${index + 1}`;
  const ageRange = petAgeRange(pet);
  return (
    <MotionReveal delay={Math.min(index, 4) * 55} style={styles.card}>
      <View style={styles.petHeader}>
        {pet.imageUri ? (
          <Image
            accessibilityLabel={`${name} photo`}
            source={{ uri: pet.imageUri }}
            style={styles.petImage}
          />
        ) : (
          <View style={styles.petIcon}>
            <Ionicons name="paw-outline" color={colors.primary} size={24} />
          </View>
        )}
        <View style={styles.petHeading}>
          <Text style={styles.petName}>{name}</Text>
          <Text style={styles.subline}>
            {[pet.petType, pet.breed].filter(Boolean).join(" · ") ||
              "Pet profile"}
          </Text>
        </View>
      </View>
      <Text style={styles.detail}>
        {ageRange ? `Age range: ${ageRange}` : "Age not specified"}
      </Text>
      {pet.birthday ? (
        <Text style={styles.detail}>
          Date of birth: {readableDate(pet.birthday)}
        </Text>
      ) : null}
      <Text style={styles.detail}>
        Gender: {pet.gender || "Not set"} · Temperament:{" "}
        {pet.temperament || "Not set"}
      </Text>
      <Text style={styles.detail}>
        {pet.sizeCategory ? `Size: ${pet.sizeCategory}` : pet.weightKg == null
          ? "Size not recorded" : `Size: ${petSizeCategoryForWeight(pet.weightKg) ?? "Not recorded"}`}
      </Text>
      {combinedPetNotes(pet) ? (
        <Text numberOfLines={3} style={styles.detail}>
          {combinedPetNotes(pet)}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <MotionPressable
          accessibilityLabel={`Edit ${name}`}
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/setup-profile",
              params: { section: "pet", pet: String(index) },
            })
          }
          style={styles.actionButton}
        >
          <Ionicons name="create-outline" color={colors.primary} size={18} />
          <Text style={styles.editText}>Edit pet</Text>
        </MotionPressable>
        <MotionPressable
          accessibilityLabel={`Delete ${name}`}
          accessibilityRole="button"
          onPress={onDelete}
          style={styles.actionButton}
        >
          <Ionicons name="trash-outline" color={colors.error} size={18} />
          <Text style={styles.deleteText}>Delete pet</Text>
        </MotionPressable>
      </View>
    </MotionReveal>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    gap: spacing.sm,
  },
  petHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  petHeading: { flex: 1, gap: spacing.xs },
  petName: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 17,
  },
  subline: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  petImage: {
    width: 56,
    height: 56,
    borderRadius: radius.input,
    backgroundColor: colors.surfaceMuted,
  },
  petIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.input,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  detail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  actionButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  editText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  deleteText: {
    color: colors.error,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  pressed: { opacity: 0.75 },
});
