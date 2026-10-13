import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { readableDate } from "@/features/availability/dates";
import type {
  OwnerProfile,
  PetProfile,
} from "@/features/profiles/ProfileStore";
import { formatPetAge } from "@/features/profiles/petAge";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function scheduleSummary(profile: OwnerProfile): string {
  const schedule = profile.schedule;
  if (schedule.mode === "none") return "Not set";
  if (schedule.mode === "weekly")
    return (
      schedule.weekdays.map((day) => WEEKDAYS[day]).join(", ") || "Not set"
    );
  const dates = schedule.dates.map(readableDate);
  return dates.length > 3
    ? `${dates.slice(0, 3).join(", ")} +${dates.length - 3} more`
    : dates.join(", ") || "Not set";
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Text style={styles.detail}>
      <Text style={styles.detailLabel}>{label}: </Text>
      {value}
    </Text>
  );
}

function PetCard({ pet, index }: { pet: PetProfile; index: number }) {
  const age = formatPetAge(pet.birthday);
  return (
    <Pressable
      accessibilityLabel={`Edit ${pet.name || `pet ${index + 1}`} profile`}
      accessibilityRole="button"
      onPress={() =>
        router.push({
          pathname: "/setup-profile",
          params: { section: "pet", pet: String(index) },
        })
      }
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.petHeader}>
        {pet.imageUri ? (
          <Image
            accessibilityLabel={`${pet.name} photo`}
            source={{ uri: pet.imageUri }}
            style={styles.petImage}
          />
        ) : (
          <View style={styles.petIcon}>
            <Ionicons name="paw-outline" color={colors.primary} size={24} />
          </View>
        )}
        <View style={styles.petHeading}>
          <Text style={styles.cardTitle}>{pet.name || `Pet ${index + 1}`}</Text>
          <Text style={styles.subline}>
            {[pet.breed, age].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Ionicons name="create-outline" color={colors.primary} size={20} />
      </View>
      <Detail
        label="Birthday"
        value={pet.birthday ? readableDate(pet.birthday) : "Not set"}
      />
      <Detail label="Temperament" value={pet.temperament || "Not set"} />
      {/* <Text numberOfLines={2} style={styles.detail}>
        <Text style={styles.detailLabel}>Details: </Text>
        {pet.details || "Not set"}
      </Text> */}
      <Text numberOfLines={2} style={styles.detail}>
        <Text style={styles.detailLabel}>Care instructions: </Text>
        {pet.careNeeds || "Not set"}
      </Text>
    </Pressable>
  );
}

export function OwnerProfileSettings({
  profile,
}: {
  profile: OwnerProfile | null;
}) {
  return (
    <>
      <Text style={styles.sectionTitle}>Your profile</Text>
      <Pressable
        accessibilityLabel="Edit your profile"
        accessibilityRole="button"
        onPress={() =>
          router.push({
            pathname: "/setup-profile",
            params: { section: "owner" },
          })
        }
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.cardHeading}>
          <Ionicons name="person-outline" color={colors.primary} size={23} />
          <Text style={styles.cardTitle}>Owner profile</Text>
          <Ionicons name="create-outline" color={colors.primary} size={20} />
        </View>
        {profile ? (
          <>
            <Detail label="Name" value={profile.name} />
            <Detail label="Email" value={profile.email || "Not set"} />
            <Detail label="Address or neighborhood" value={profile.address} />
            <Detail
              label="Preferred care days"
              value={scheduleSummary(profile)}
            />
            <Detail label="Number of pets" value={String(profile.petCount)} />
          </>
        ) : (
          <Text style={styles.detail}>Set up your owner profile.</Text>
        )}
      </Pressable>

      <View style={styles.petAddContainer}>
        <Text style={styles.sectionTitle}>Pet profiles</Text>

        <Pressable
          onPress={() =>
            router.push({
              pathname: "/setup-profile",
              params: { section: "owner" },
            })
          }
          style={styles.petAddContent}
        >
          <Text style={styles.petAddButtonName}>Add pet</Text>
          <Ionicons
            name="add"
            color={colors.text}
            size={20}
            style={styles.petAddButton}
          />
        </Pressable>
      </View>
      {profile?.pets.length ? (
        profile.pets.map((pet, index) => (
          <PetCard key={index} pet={pet} index={index} />
        ))
      ) : (
        <Text style={styles.detail}>
          Your pets will appear here after setup.
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
    marginTop: spacing.xxxl,
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    gap: spacing.sm,
  },
  pressed: { opacity: 0.75 },
  cardHeading: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  petAddContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  petAddContent: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderWidth: 6,
    borderStyle: "solid",
    borderColor: colors.primarySoft,
    borderRadius: radius.button,
    color: colors.primary,
    gap: spacing.xs,
  },
  petAddButton: {
    color: colors.primary,
  },
  petAddButtonName: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
  },
  cardTitle: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 15,
  },
  detail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  detailLabel: {
    color: colors.text,
    fontFamily: fontFamily.bold,
  },
  petHeader: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  petHeading: {
    flex: 1,
    gap: spacing.xs,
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
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.input,
    backgroundColor: colors.primarySoft,
  },
});
