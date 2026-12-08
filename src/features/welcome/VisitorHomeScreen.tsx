import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { useScreenSafeAreaEdges, useUtilityHeaderVisible } from "@/components/navigation/useUtilityHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { BusinessCard } from "@/features/businesses/BusinessCard";
import { useBusinessDirectory } from "@/features/businesses/BusinessDirectoryStore";
import { useBusinesses } from "@/features/businesses/useBusinesses";
import { useAccountState } from "@/features/roles/useAccountState";
import { SitterCard } from "@/features/sitters/SitterCard";
import { useSitterDirectory } from "@/features/sitters/SitterDirectoryStore";
import { isBackendConfigured } from "@/lib/backendConfig";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

export function VisitorHomeScreen() {
  const { user, role, status, navigationMode, error: accountError } = useAccountState();
  const hasUtilityHeader = useUtilityHeaderVisible();
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { publicSitters: sitters, isReady: sittersReady, error: sittersError, retryLoad: retrySitters } = useSitterDirectory();
  const businesses = useBusinesses();
  const { isReady: businessesReady, error: businessesError, retryLoad: retryBusinesses } = useBusinessDirectory();
  const workspaceRoute = navigationMode === "provider-pending" ? "/settings"
    : role === "owner" ? "/home" : role === "sitter" ? "/sitters/home"
      : role === "pet-business" ? "/stores" : role === "admin" ? "/admin" : "/choose-role";
  if (status === "initializing" || status === "resolving-role")
    return <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}><LoadingState label="Restoring your account…" /></SafeAreaView>;
  return <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
    <ScrollView contentContainerStyle={styles.content}>
      {accountError ? <View style={styles.loadError}><Text accessibilityRole="alert" style={styles.subtitle}>{accountError}</Text></View> : null}
      <View style={[styles.top, hasUtilityHeader && styles.topEnd]}>{!hasUtilityHeader ? <PetsyLogo variant="primary" size={28} showWordmark /> : null}<Pressable accessibilityRole="button" onPress={() => router.push((role || user ? workspaceRoute : "/sign-in") as Href)} style={styles.signIn}><Text style={styles.signInText}>{role ? "My workspace" : user ? "Finish setup" : "Sign in"}</Text></Pressable></View>
      <View style={styles.hero}><Text style={styles.eyebrow}>EXPLORE PETSY</Text><Text style={styles.title}>{role ? "Discover care nearby." : "Take a look around."}</Text><Text style={styles.heroSubtitle}>{role ? "Find pet sitters and local pet businesses. Your workspace is one tap away." : user ? "Browse local care, then finish setting up your account when you are ready." : "Browse pet sitters and businesses freely. Sign in when you want to request care or ask about a service."}</Text><Pressable accessibilityRole="button" onPress={() => router.push("/sitters")} style={styles.heroAction}><Text style={styles.heroActionText}>Explore sitters</Text><Ionicons name="arrow-forward" color={colors.textOnPrimary} size={18} /></Pressable></View>
      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Pet sitters</Text><Pressable accessibilityRole="button" onPress={() => router.push("/sitters")} style={styles.seeAll}><Text style={styles.seeAllText}>See all</Text><Ionicons name="arrow-forward" color={colors.primary} size={16} /></Pressable></View>
      {!sittersReady ? <LoadingState compact label="Loading sitters…" /> : sittersError ? <View style={styles.loadError}><Text accessibilityRole="alert" style={styles.subtitle}>{sittersError}</Text><Pressable accessibilityRole="button" onPress={() => { void retrySitters(); }}><Text style={styles.seeAllText}>Retry sitters</Text></Pressable></View> : sitters[0] ? <SitterCard sitter={sitters[0]} /> : <EmptyState compact icon="paw-outline" title="No sitters yet" description={isBackendConfigured ? "Sitter profiles will appear here when members publish them." : "Sitter profiles saved on this device will appear here."} />}
      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Pet businesses</Text><Pressable accessibilityRole="button" onPress={() => router.push("/stores")} style={styles.seeAll}><Text style={styles.seeAllText}>See all</Text><Ionicons name="arrow-forward" color={colors.primary} size={16} /></Pressable></View>
      {!businessesReady ? <LoadingState compact label="Loading businesses…" /> : businessesError ? <View style={styles.loadError}><Text accessibilityRole="alert" style={styles.subtitle}>{businessesError}</Text><Pressable accessibilityRole="button" onPress={() => { void retryBusinesses(); }}><Text style={styles.seeAllText}>Retry businesses</Text></Pressable></View> : businesses[0] ? <BusinessCard business={businesses[0]} /> : <EmptyState compact icon="storefront-outline" title="No businesses yet" description={isBackendConfigured ? "Admin-managed business listings will appear here." : "Business profiles saved on this device will appear here."} />}
      <View style={styles.footerLinks}>
        <FooterLink label="About Petsy" icon="information-circle-outline" onPress={() => router.push("/about")} />
        {!user ? <FooterLink label="Become a provider" icon="briefcase-outline" onPress={() => router.push("/providers" as Href)} /> : null}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { width: "100%", maxWidth: layout.contentMaxWidth, alignSelf: "center", paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: layout.floatingNavClearance },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  topEnd: { justifyContent: "flex-end" },
  signIn: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.md },
  signInText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  hero: { marginTop: spacing.xxl, padding: spacing.xxl, borderRadius: radius.modal, backgroundColor: colors.primary, gap: spacing.md },
  eyebrow: { color: colors.secondary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  title: { color: colors.textOnPrimary, fontFamily: fontFamily.extrabold, fontSize: 32, lineHeight: 38 },
  subtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  loadError: { gap: spacing.sm },
  heroSubtitle: { color: colors.textOnPrimary, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  heroAction: { alignSelf: "flex-start", minHeight: 46, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: colors.primaryHover },
  heroActionText: { color: colors.textOnPrimary, fontFamily: fontFamily.bold, fontSize: 13 },
  sectionHeader: { marginTop: spacing.xxxl, marginBottom: spacing.md, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 21 },
  seeAll: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  seeAllText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  footerLinks: {
    marginTop: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  footerLink: {
    minHeight: 44,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    marginLeft: -spacing.sm,
    borderRadius: radius.input,
  },
  footerLinkHighlighted: { backgroundColor: colors.primarySoft },
  footerLinkText: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 13 },
  footerLinkTextHighlighted: { color: colors.primary, textDecorationLine: "underline" },
});

function FooterLink({ label, icon, onPress }: {
  label: string;
  icon: "information-circle-outline" | "briefcase-outline";
  onPress: () => void;
}) {
  const [highlighted, setHighlighted] = useState(false);
  return <MotionPressable
    accessibilityRole="link"
    accessibilityLabel={label}
    onPress={onPress}
    onHoverIn={() => setHighlighted(true)}
    onHoverOut={() => setHighlighted(false)}
    onFocus={() => setHighlighted(true)}
    onBlur={() => setHighlighted(false)}
    hoverScale={1.02}
    style={[styles.footerLink, highlighted && styles.footerLinkHighlighted]}
  >
    <Ionicons name={icon} size={16} color={highlighted ? colors.primary : colors.textMuted} />
    <Text style={[styles.footerLinkText, highlighted && styles.footerLinkTextHighlighted]}>{label}</Text>
  </MotionPressable>;
}
