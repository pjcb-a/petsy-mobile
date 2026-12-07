import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { ActivityIndicator, Text } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAuth } from "@/features/auth/AuthStore";
import { useRole } from "@/features/roles/RoleStore";
import { validMarketplaceIntent } from "@/features/roles/marketplaceIntent";
import { colors } from "@/styles/global";

import { BusinessProfileForm } from "@/features/businesses/BusinessProfileForm";
import { ProviderApplicationScreen } from "@/features/providers/ProviderApplicationScreen";
import { OwnerProfileForm } from "./OwnerProfileForm";
import { hasCompleteOwnerProfile, useProfiles } from "./ProfileStore";
import { SitterProfileForm } from "./SitterProfileForm";

export function ProfileSetupScreen() {
  const { section, pet: petParam, returnTo, bookingSitterId, bookingServiceId, inquiryBusinessId } = useLocalSearchParams<{
    section?: string;
    pet?: string;
    returnTo?: string;
    bookingSitterId?: string;
    bookingServiceId?: string;
    inquiryBusinessId?: string;
  }>();
  const { role, restricted, accountId, providerOperational, providerClassification, isReady: roleReady } = useRole();
  const { user, isReady: authReady } = useAuth();
  const metadata = user?.user_metadata;
  const registeredName = typeof metadata?.full_name === "string" ? metadata.full_name : typeof metadata?.name === "string" ? metadata.name : "";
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
  if (!authReady || !user || !roleReady || !isReady) {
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
  if (!role || restricted) return <Redirect href="/choose-role" />;
  if (role === "admin") return <Redirect href={"/admin" as Href} />;
  if (role === "sitter" && providerClassification === "organization" && !providerOperational)
    return <ProviderApplicationScreen />;
  if (
    role === "pet-business" &&
    business &&
    business.ownerAccountId !== accountId
  )
    return (
      <Screen>
        <Text accessibilityRole="alert" style={{ color: colors.error }}>
          This business belongs to another account.
        </Text>
        <PrimaryButton
          label="Open Settings"
          onPress={() => router.replace("/settings")}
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
      key={`owner-${user.id}-${mode}-${petIndex}`}
      initial={owner}
      registeredEmail={user.email ?? ""}
      registeredName={registeredName}
      save={saveOwner}
      mode={mode}
      selectedPetIndex={petIndex}
      returnTo={returnTo === "/sitters" ? returnTo : undefined}
      intent={validMarketplaceIntent({ bookingSitterId, bookingServiceId, inquiryBusinessId })}
    />
  ) : role === "sitter" ? (
    <SitterProfileForm
      key={`sitter-${user.id}`}
      initial={sitter}
      registeredName={registeredName}
      save={saveSitter}
      afterSave={!providerOperational ? "/providers/application" as Href : undefined}
    />
  ) : (
    <BusinessProfileForm
      key="business"
      initial={business}
      save={saveBusiness}
      afterSave={!providerOperational ? "/providers/application" as Href : undefined}
    />
  );
}
