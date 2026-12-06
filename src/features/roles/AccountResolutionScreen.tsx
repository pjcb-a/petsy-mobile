import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAuth } from "@/features/auth/AuthStore";
import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import { hasCompleteOwnerProfile, hasCompleteSitterProfile, useProfiles } from "@/features/profiles/ProfileStore";
import { colors, fontFamily, spacing } from "@/styles/global";

import { marketplaceDestination, validMarketplaceIntent, hasMarketplaceIntent } from "./marketplaceIntent";
import { useRole } from "./RoleStore";

export function AccountResolutionScreen() {
  const params = useLocalSearchParams<{ bookingSitterId?: string; bookingServiceId?: string; inquiryBusinessId?: string }>();
  const intent = validMarketplaceIntent(params);
  const { user, isReady: authReady, signOut } = useAuth();
  const { role, restricted, providerOperational, providerClassification, isReady, error, retryLoad } = useRole();
  const { owner, sitter, business, isReady: profilesReady } = useProfiles();

  if (!authReady || !isReady || role && role !== "admin" && !profilesReady)
    return <Screen><ActivityIndicator color={colors.primary} /></Screen>;
  if (!user) return <Redirect href="/sign-in" />;
  if (error) return <Screen><View style={styles.content}>
    <Text accessibilityRole="alert" style={styles.title}>{error}</Text>
    <PrimaryButton label="Try again" onPress={() => { void retryLoad(); }} />
  </View></Screen>;
  if (restricted || !role) return <Screen><View style={styles.content}>
    <Text style={styles.title}>Account review required</Text>
    <Text style={styles.description}>Your saved account history is preserved. Petsy must resolve your account role before you can use a workspace.</Text>
    <PrimaryButton label="Browse Petsy" onPress={() => router.replace("/")} />
    <PrimaryButton label="Sign out" onPress={() => { void signOut().then(() => router.replace("/")); }} />
  </View></Screen>;
  if (role === "owner") return <Redirect href={hasMarketplaceIntent(intent)
    ? hasCompleteOwnerProfile(owner) ? marketplaceDestination(intent) : { pathname: "/setup-profile", params: intent }
    : "/home"} />;
  if (role === "admin") return <Redirect href={"/admin" as Href} />;
  if ((role === "sitter" && providerClassification === "independent" && !hasCompleteSitterProfile(sitter)) ||
      (role === "pet-business" && !hasCompleteBusinessProfile(business)))
    return <Redirect href="/setup-profile" />;
  if (hasMarketplaceIntent(intent) || !providerOperational) return <Redirect href={"/providers/application" as Href} />;
  return <Redirect href={role === "sitter" ? "/sitters/home" : "/business/home"} />;
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: "center", gap: spacing.lg, padding: spacing.xl },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 24 },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
});
