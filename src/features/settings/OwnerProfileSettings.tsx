import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { OwnerProfile } from "@/features/profiles/ProfileStore";
import { useAuth } from "@/features/auth/AuthStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Text style={styles.detail}>
      <Text style={styles.detailLabel}>{label}: </Text>
      {value}
    </Text>
  );
}

export function OwnerProfileSettings({
  profile,
}: {
  profile: OwnerProfile | null;
}) {
  const { user } = useAuth();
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
            <Detail label="Email" value={user?.email || "Not set"} />
            <Detail label="Address or neighborhood" value={profile.address} />
          </>
        ) : (
          <Text style={styles.detail}>Set up your owner profile.</Text>
        )}
      </Pressable>
      {profile ? (
        <>
          <Text style={styles.sectionTitle}>Pet profiles</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/pets")}
            style={({ pressed }) => [
              styles.cardPet,
              styles.manageRow,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="paw-outline" color={colors.primary} size={23} />
            <View style={styles.manageCopy}>
              <Text style={styles.cardTitle}>Manage pets</Text>
              <Text style={styles.detail}>
                {profile.pets.length} registered {profile.pets.length === 1 ? "pet" : "pets"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" color={colors.primary} size={20} />
          </Pressable>
        </>
      ) : null}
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
  cardPet: {
    backgroundColor: colors.primarySoft,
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
  detailLabel: { color: colors.text, fontFamily: fontFamily.bold },
  manageRow: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  manageCopy: { flex: 1, gap: spacing.xs },
});
