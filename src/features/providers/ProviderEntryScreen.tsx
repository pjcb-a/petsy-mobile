import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useAuth } from "@/features/auth/AuthStore";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function ProviderEntryScreen() {
  const { user, isReady: authReady } = useAuth();
  const { role, isReady: roleReady } = useRole();
  const desktop = useWindowDimensions().width >= 800;
  const openSitterAccount = () => {
    if (user) router.push("/choose-role");
    else router.push({ pathname: "/sign-in", params: { returnTo: "/choose-role" } });
  };
  return <Screen><View style={styles.content}>
    <Pressable accessibilityRole="link" onPress={() => router.push("/")} style={styles.back}><Ionicons name="arrow-back" size={18} color={colors.primary} /><Text style={styles.link}>Explore Petsy</Text></Pressable>
    <Text style={styles.eyebrow}>PROVIDE CARE WITH PETSY</Text>
    <Text style={styles.title}>Choose a provider path</Text>
    <Text style={styles.body}>Pet Sitters and Pet Business Owners have separate account roles. Complete your profile and application, then wait for Admin review, verification, and activation before your listing or dashboard becomes available.</Text>
    {user ? <View style={styles.notice}><Text style={styles.body}>This signed-in account already has an assigned {role ? role.replaceAll("-", " ") : "account"} role. Provider registration cannot add another role to it.</Text>
      {role === "sitter" || role === "pet-business" ? <Pressable accessibilityRole="link" onPress={() => router.push("/providers/application" as Href)} style={styles.secondaryAction}><Text style={styles.link}>Continue your provider application</Text></Pressable> : null}
    </View> : null}
    <View style={[styles.cards, desktop && styles.cardsDesktop]}>
      <View style={[styles.card, desktop && styles.cardDesktop]}>
        <View style={styles.cardCopy}>
          <Ionicons name="storefront-outline" size={29} color={colors.primary} />
          <Text style={styles.cardTitle}>Pet Business Owner</Text>
          <Text style={styles.availabilityOpen}>Applications open</Text>
          <Text style={styles.body}>Register a business account, add your establishment and services, then submit an application for review.</Text>
        </View>
        <PrimaryButton label="Register a pet business" disabled={Boolean(user)} busy={!authReady} hoverScale={1.01} onPress={() => router.push("/providers/business/register" as Href)} />
      </View>
      <View style={[styles.card, desktop && styles.cardDesktop]}>
        <View style={styles.cardCopy}>
          <Ionicons name="paw-outline" size={29} color={colors.primary} />
          <Text style={styles.cardTitle}>Pet Sitter</Text>
          <Text style={styles.availabilityInvite}>By invitation only</Text>
          <Text style={styles.body}>Independent and organization providers share the Pet Sitter role. Public applications are closed; authorized providers can sign in to complete onboarding.</Text>
        </View>
        <PrimaryButton label={user && role === "sitter" ? "Continue as a Pet Sitter" : "Sign in as a Pet Sitter"} variant="outline" disabled={Boolean(user) && role !== "sitter"} busy={!authReady || Boolean(user) && !roleReady} hoverScale={1.01} onPress={openSitterAccount} />
      </View>
    </View>
  </View></Screen>;
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxxl },
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29 },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  cards: { gap: spacing.lg },
  cardsDesktop: { flexDirection: "row" },
  card: { gap: spacing.md, padding: spacing.xl, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  cardDesktop: { flex: 1 },
  cardCopy: { flexGrow: 1, gap: spacing.md },
  cardTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 19 },
  availabilityOpen: { alignSelf: "flex-start", paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    borderRadius: radius.pill, color: colors.success, backgroundColor: colors.successSoft, fontFamily: fontFamily.bold, fontSize: 12 },
  availabilityInvite: { alignSelf: "flex-start", paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    borderRadius: radius.pill, color: colors.warning, backgroundColor: colors.warningSoft, fontFamily: fontFamily.bold, fontSize: 12 },
  secondaryAction: { minHeight: 44, justifyContent: "center" },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  notice: { padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.warningSoft },
});
