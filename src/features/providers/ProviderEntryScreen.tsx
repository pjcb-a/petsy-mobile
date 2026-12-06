import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { useAuth } from "@/features/auth/AuthStore";
import { useRole } from "@/features/roles/RoleStore";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export function ProviderEntryScreen() {
  const { user } = useAuth();
  const { role } = useRole();
  return <Screen><View style={styles.content}>
    <Pressable accessibilityRole="link" onPress={() => router.push("/")} style={styles.back}><Ionicons name="arrow-back" size={18} color={colors.primary} /><Text style={styles.link}>Explore Petsy</Text></Pressable>
    <Text style={styles.eyebrow}>PROVIDE CARE WITH PETSY</Text>
    <Text style={styles.title}>Choose a provider path</Text>
    <Text style={styles.body}>Each provider has its own account role. Complete your profile and application, then wait for Admin review, verification, and activation before your listing or dashboard becomes available.</Text>
    {user ? <View style={styles.notice}><Text style={styles.body}>This signed-in account already has an assigned {role ? role.replaceAll("-", " ") : "account"} role. Provider registration cannot add another role to it.</Text>
      {role === "sitter" || role === "pet-business" ? <Pressable accessibilityRole="link" onPress={() => router.push("/providers/application" as Href)} style={styles.secondaryAction}><Text style={styles.link}>Continue your provider application</Text></Pressable> : null}
    </View> : null}
    <View style={styles.card}>
      <Ionicons name="storefront-outline" size={29} color={colors.primary} />
      <Text style={styles.cardTitle}>Pet Business Owner</Text>
      <Text style={styles.body}>Register a business account, add your establishment and services, then submit an application for review.</Text>
      <Pressable accessibilityRole="link" disabled={Boolean(user)} onPress={() => router.push("/providers/business/register" as Href)} style={[styles.action, user && styles.disabled]}><Text style={styles.actionText}>Register a pet business</Text></Pressable>
    </View>
    <View style={styles.card}>
      <Ionicons name="paw-outline" size={29} color={colors.primary} />
      <Text style={styles.cardTitle}>Pet Sitter</Text>
      <Text style={styles.body}>Independent and organization providers use the Pet Sitter role. Public sitter applications are not open yet; authorized providers can sign in to complete their application.</Text>
      <Pressable accessibilityRole="link" onPress={() => router.push("/sign-in")} style={styles.secondaryAction}><Text style={styles.link}>Sign in with a provisioned sitter account</Text></Pressable>
    </View>
  </View></Screen>;
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxxl },
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 29 },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  card: { gap: spacing.md, padding: spacing.xl, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  cardTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 19 },
  action: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.button, backgroundColor: colors.primary },
  actionText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 14 },
  secondaryAction: { minHeight: 44, justifyContent: "center" },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  disabled: { opacity: 0.45 },
  notice: { padding: spacing.md, borderRadius: radius.input, backgroundColor: colors.warningSoft },
});
