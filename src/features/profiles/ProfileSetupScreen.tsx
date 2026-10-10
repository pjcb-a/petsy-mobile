import { Redirect, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Text } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useRole } from "@/features/roles/RoleStore";
import { colors } from "@/styles/global";

import { OwnerProfileForm } from "./OwnerProfileForm";
import { hasCompleteOwnerProfile, useProfiles } from "./ProfileStore";
import { SitterProfileForm } from "./SitterProfileForm";

export function ProfileSetupScreen() {
  const { section, pet: petParam } = useLocalSearchParams<{ section?: string; pet?: string }>();
  const { role, isReady: roleReady } = useRole();
  const { owner, sitter, isReady, error, saveOwner, saveSitter, retryLoad } = useProfiles();
  if (!roleReady || !isReady) {
    return (
      <Screen>
        {error ? (
          <>
            <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>
            <PrimaryButton label="Try again" onPress={() => { void retryLoad(); }} />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </Screen>
    );
  }
  if (!role) return <Redirect href="/choose-role" />;
  const petIndex = Number(petParam);
  const canEdit = hasCompleteOwnerProfile(owner);
  const mode = canEdit && section === "owner" ? "owner" :
    canEdit && section === "pet" && Number.isInteger(petIndex) && petIndex >= 0 && petIndex < owner!.petCount ? "pet" : "setup";
  return role === "owner" ? (
    <OwnerProfileForm key={`owner-${mode}-${petIndex}`} initial={owner} save={saveOwner} mode={mode} selectedPetIndex={petIndex} />
  ) : (
    <SitterProfileForm key="sitter" initial={sitter} save={saveSitter} />
  );
}
