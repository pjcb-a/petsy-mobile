import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { PetsyLogo } from "@/components/branding/PetsyLogo";
import { MotionPressable } from "@/components/ui/MotionPressable";
import type { Sitter } from "@/features/sitters/model";
import { petNannyLinks, providerExternalLinks } from "@/features/sitters/petNannyBranding";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { LandingViewportReveal } from "./LandingViewportReveal";

function FooterLink({ label, onPress, icon, external = false }: {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  external?: boolean;
}) {
  const [highlighted, setHighlighted] = useState(false);
  return <MotionPressable
    accessibilityRole="link"
    accessibilityLabel={external ? `Open ${label} in browser` : label}
    onPress={onPress}
    onHoverIn={() => setHighlighted(true)}
    onHoverOut={() => setHighlighted(false)}
    onFocus={() => setHighlighted(true)}
    onBlur={() => setHighlighted(false)}
    hoverScale={1.02}
    style={[styles.link, highlighted && styles.linkHighlighted]}
  >
    {icon}
    <Text style={[styles.linkText, highlighted && styles.linkTextHighlighted]}>{label}</Text>
    {external ? <Ionicons name="open-outline" size={14} color={colors.primary} /> : null}
  </MotionPressable>;
}

function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.column}>
    <Text accessibilityRole="header" style={styles.groupTitle}>{title}</Text>
    <View style={styles.linkList}>{children}</View>
  </View>;
}

export function LandingFooter({ nativeVisible, petNanny, existingAccount, onBackToTop, onProviderOpportunities }: {
  nativeVisible: boolean;
  petNanny: Sitter | null;
  existingAccount: boolean;
  onBackToTop: () => void;
  onProviderOpportunities: () => void;
}) {
  const partnerLinks = petNanny ? providerExternalLinks(petNanny) : petNannyLinks;
  const openExternal = (url: string) => { void WebBrowser.openBrowserAsync(url); };
  const goTo = (path: Href) => router.push(path);

  return <View style={styles.footer}>
    <View style={styles.content}>
      <LandingViewportReveal nativeVisible={nativeVisible} variant="up">
        <View style={styles.columns}>
          <View style={[styles.column, styles.brandColumn]}>
            <PetsyLogo variant="primary" size={36} showWordmark />
            <Text style={styles.description}>Explore pet sitting and local pet businesses in one welcoming place.</Text>
          </View>
          <FooterGroup title="Explore">
            <FooterLink label="Home" onPress={onBackToTop} />
            <FooterLink label="Find Pet Sitters" onPress={() => goTo("/sitters")} />
            <FooterLink label="Pet Businesses" onPress={() => goTo("/stores")} />
            <FooterLink label="Available Services" onPress={() => goTo("/sitters")} />
          </FooterGroup>
          <FooterGroup title="For Providers">
            <FooterLink label="Become a Provider" onPress={() => goTo("/providers" as Href)} />
            <FooterLink label="Independent Pet Sitter" onPress={onProviderOpportunities} />
            <FooterLink label="Pet Sitting Organization" onPress={onProviderOpportunities} />
            <FooterLink label="Pet Business Owner" onPress={() => goTo((existingAccount ? "/providers" : "/providers/business/register") as Href)} />
          </FooterGroup>
          <FooterGroup title="Support and Information">
            <FooterLink label="About Petsy" onPress={() => goTo("/about")} />
          </FooterGroup>
          <FooterGroup title="Our Partner">
            {petNanny ? <FooterLink label="Pet Nanny profile" onPress={() => goTo({ pathname: "/sitters/[id]", params: { id: petNanny.id } })} /> : null}
            {partnerLinks.facebookUrl ? <FooterLink label="Pet Nanny Facebook" external icon={<Ionicons name="logo-facebook" size={17} color={colors.primary} />} onPress={() => openExternal(partnerLinks.facebookUrl!)} /> : null}
            {partnerLinks.websiteUrl ? <FooterLink label="Pet Nanny website" external icon={<Ionicons name="globe-outline" size={17} color={colors.primary} />} onPress={() => openExternal(partnerLinks.websiteUrl!)} /> : null}
          </FooterGroup>
        </View>
      </LandingViewportReveal>
      <View style={styles.bottom}>
        <Text style={styles.copyright}>© {new Date().getFullYear()} Petsy</Text>
        <MotionPressable accessibilityRole="button" accessibilityLabel="Back to top" onPress={onBackToTop} hoverScale={1.02} style={styles.backToTop}>
          <Text style={styles.backToTopText}>Back to top</Text>
          <Ionicons name="arrow-up" size={17} color={colors.primary} />
        </MotionPressable>
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  footer: { width: "100%", backgroundColor: colors.surfaceMuted, borderTopWidth: 1, borderTopColor: colors.border },
  content: { width: "100%", maxWidth: 1200, alignSelf: "center", paddingHorizontal: spacing.xl, paddingVertical: spacing.xxxl },
  columns: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xxl },
  column: { flexBasis: 160, flexGrow: 1, minWidth: 150, gap: spacing.md },
  brandColumn: { flexBasis: 220, maxWidth: 300 },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  groupTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 14 },
  linkList: { gap: spacing.xs },
  link: { minHeight: 44, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.xs,
    paddingHorizontal: spacing.sm, marginLeft: -spacing.sm, borderRadius: radius.input },
  linkHighlighted: { backgroundColor: colors.primarySoft },
  linkText: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 13 },
  linkTextHighlighted: { color: colors.primary, textDecorationLine: "underline" },
  bottom: { marginTop: spacing.xxxl, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.borderStrong,
    flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  copyright: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12 },
  backToTop: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  backToTopText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
});
