import { Redirect, router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Text } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useRole } from "@/features/roles/RoleStore";
import { colors } from "@/styles/global";

import { BusinessProfileForm } from "@/features/businesses/BusinessProfileForm";
import { DEMO_MODE } from "@/features/demo/demoMode";
import {
  demoBusinessProfile,
  demoOwnerProfile,
  demoSitterProfile,
} from "@/features/demo/demoProfiles";
import { OwnerProfileForm } from "./OwnerProfileForm";
import { hasCompleteOwnerProfile, useProfiles } from "./ProfileStore";
import { SitterProfileForm } from "./SitterProfileForm";

export function ProfileSetupScreen() {
  const { section, pet: petParam } = useLocalSearchParams<{
    section?: string;
    pet?: string;
  }>();
  const { role, accountId, isReady: roleReady } = useRole();
  const {
    owner,
    sitter,
    business,
    isReady,
    error,
    saveOwner,
    saveSitter,
    saveBusiness,
    retryLoad,
  } = useProfiles();
  if (!roleReady || !isReady) {
    return (
      <Screen>
        {error ? (
          <>
            <Text accessibilityRole="alert" style={{ color: colors.error }}>
              {error}
            </Text>
            <PrimaryButton
              label="Try again"
              onPress={() => {
                void retryLoad();
              }}
            />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </Screen>
    );
  }
  if (!role) return <Redirect href="/choose-role" />;
  if (
    role === "pet-business" &&
    business &&
    business.ownerAccountId !== accountId
  )
    return (
      <Screen>
        <Text accessibilityRole="alert" style={{ color: colors.error }}>
          This business belongs to another local account.
        </Text>
        <PrimaryButton
          label="Choose role"
          onPress={() => router.replace("/choose-role")}
        />
      </Screen>
    );
  const petIndex = Number(petParam);
  const canEdit = hasCompleteOwnerProfile(owner);
  const mode =
    canEdit && section === "owner"
      ? "owner"
      : owner &&
          section === "pet" &&
          Number.isInteger(petIndex) &&
          petIndex >= 0 &&
          petIndex < owner.petCount
        ? "pet"
        : canEdit && section === "add-pet" && owner!.petCount < 20
          ? "add-pet"
          : "setup";
  return role === "owner" ? (
    <OwnerProfileForm
      key={`owner-${mode}-${petIndex}`}
      initial={
        owner ?? (DEMO_MODE && mode === "setup" ? demoOwnerProfile : null)
      }
      save={saveOwner}
      mode={mode}
      selectedPetIndex={petIndex}
    />
  ) : role === "sitter" ? (
    <SitterProfileForm
      key="sitter"
      initial={sitter}
      demoDefaults={DEMO_MODE && !sitter ? demoSitterProfile : undefined}
      save={saveSitter}
    />
  ) : (
    <BusinessProfileForm
      key="business"
      initial={business}
      demoDefaults={DEMO_MODE && !business ? demoBusinessProfile : undefined}
      save={saveBusiness}
    />
  );
}
