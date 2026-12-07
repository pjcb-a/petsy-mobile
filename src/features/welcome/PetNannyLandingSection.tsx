import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { MotionPressable } from "@/components/ui/MotionPressable";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import type { Sitter } from "@/features/sitters/model";
import {
  petNannyLinks,
  petNannyLogoFallback,
  providerExternalLinks,
} from "@/features/sitters/petNannyBranding";
import { ProviderIndicators } from "@/features/sitters/ProviderIndicators";
import { usePublicProviderCatalog } from "@/features/sitters/PublicProviderCatalog";
import { advertisedPriceText } from "@/features/sitterWorkspace/catalogTypes";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { LandingViewportReveal } from "./LandingViewportReveal";

const suppliedServiceNames = [
  "Dog Walking & Outings",
  "Vet Runs & Grooming Companion",
  "Overnight Pet Sitting",
  "Stay-in Pet Sitting",
  "Wedding Pet Handler",
] as const;

export function PetNannyLandingSection({
  provider,
  desktop,
  nativeVisible,
}: {
  provider: Sitter | null;
  desktop: boolean;
  nativeVisible: boolean;
}) {
  const { catalog, error } = usePublicProviderCatalog(provider?.id ?? "");
  const organization =
    provider?.providerClassification === "organization" ? provider : null;
  const links = organization
    ? providerExternalLinks(organization)
    : petNannyLinks;
  const openExternal = (url: string) => {
    void WebBrowser.openBrowserAsync(url);
  };

  return (
    <View style={styles.section}>
      <View style={[styles.intro, desktop && styles.introDesktop]}>
        <View style={styles.identity}>
          <LandingViewportReveal
            nativeVisible={nativeVisible}
            variant="left"
            delay={80}
          >
            <Image
              source={require("../../../assets/branding/PetNanny_Logo.jpg")}
              alt="Pet Nanny official logo"
              contentFit="contain"
              style={styles.logo}
            />
          </LandingViewportReveal>
          <Text style={styles.eyebrow}>PRIMARY PET SITTING PARTNER</Text>
          {organization ? (
            <View style={styles.providerRow}>
              <ProfileImage
                uri={organization.imageUri}
                fallbackSource={petNannyLogoFallback(organization)}
                name={organization.name}
                kind="business"
                size={72}
              />
              <View style={styles.providerName}>
                <Text accessibilityRole="header" style={styles.title}>
                  {organization.name}
                </Text>
                <ProviderIndicators sitter={organization} />
              </View>
            </View>
          ) : (
            <Text accessibilityRole="header" style={styles.title}>
              Meet Pet Nanny.
            </Text>
          )}
          <Text style={styles.description}>
            {organization?.experience ||
              "Our official pet sitting service provider."}
          </Text>
          {organization ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View Pet Nanny profile and services on Petsy"
              onPress={() =>
                router.push({
                  pathname: "/sitters/[id]",
                  params: { id: organization.id },
                })
              }
              style={styles.primaryAction}
            >
              <Text style={styles.primaryActionText}>
                View profile and services
              </Text>
              <Ionicons
                name="arrow-forward"
                size={18}
                color={colors.textOnPrimary}
              />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/sitters")}
              style={styles.primaryAction}
            >
              <Text style={styles.primaryActionText}>Explore pet sitting</Text>
              <Ionicons
                name="arrow-forward"
                size={18}
                color={colors.textOnPrimary}
              />
            </Pressable>
          )}
          <View style={styles.links}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Open Pet Nanny Facebook page"
              onPress={() => openExternal(links.facebookUrl!)}
              style={styles.externalLink}
            >
              <Ionicons name="logo-facebook" size={20} color={colors.primary} />
              <Text style={styles.externalText}>Facebook</Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Open Pet Nanny website"
              onPress={() => openExternal(links.websiteUrl!)}
              style={styles.externalLink}
            >
              <Ionicons name="globe-outline" size={20} color={colors.primary} />
              <Text style={styles.externalText}>Website</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.services}>
          <Text style={styles.servicesTitle}>
            {organization && catalog?.services.length
              ? "Available services"
              : "Service preview"}
          </Text>
          {organization && catalog?.services.length ? (
            catalog.services.slice(0, 5).map((service, index) => (
              <LandingViewportReveal
                key={service.id}
                nativeVisible={nativeVisible}
                variant="up"
                delay={80 + index * 65}
              >
                <MotionPressable
                  accessibilityRole="button"
                  hoverScale={1.008}
                  accessibilityLabel={`View ${service.name} on ${organization.name}'s Petsy profile`}
                  onPress={() =>
                    router.push({
                      pathname: "/sitters/[id]",
                      params: { id: organization.id },
                    })
                  }
                  style={styles.serviceRow}
                >
                  <Ionicons
                    name="paw-outline"
                    size={20}
                    color={colors.primary}
                  />
                  <View style={styles.serviceCopy}>
                    <Text style={styles.serviceName}>{service.name}</Text>
                    <Text style={styles.servicePrice}>
                      {advertisedPriceText(service.advertisedPrice)}
                      {service.advertisedBasis?.length
                        ? ` / ${service.advertisedBasis.join(" + ")}`
                        : ""}
                    </Text>
                  </View>
                  <Ionicons
                    name="arrow-forward"
                    size={17}
                    color={colors.primary}
                  />
                </MotionPressable>
              </LandingViewportReveal>
            ))
          ) : (
            <>
              {suppliedServiceNames.map((name, index) => (
                <LandingViewportReveal
                  key={name}
                  nativeVisible={nativeVisible}
                  variant="up"
                  delay={80 + index * 65}
                >
                  <View style={styles.serviceRow}>
                    <Ionicons
                      name="paw-outline"
                      size={20}
                      color={colors.primary}
                    />
                    <Text style={styles.serviceName}>{name}</Text>
                  </View>
                </LandingViewportReveal>
              ))}
            </>
          )}
          {organization && catalog?.services.length ? (
            <Text style={styles.footnote}>
              Advertised rates can change with pet size, duration, and extras.
              Review the provider catalog for current conditions.
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingVertical: spacing.xxxl },
  intro: {
    gap: spacing.xxl,
    padding: spacing.xxl,
    borderRadius: radius.modal,
    backgroundColor: colors.primarySoft,
  },
  introDesktop: { flexDirection: "row", padding: spacing.xxxl },
  identity: { flex: 1, gap: spacing.md },
  logo: { width: 164, height: 164, borderRadius: radius.card },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  providerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  providerName: { flex: 1, gap: spacing.xs },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 32,
    lineHeight: 38,
  },
  description: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  detail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  primaryAction: {
    alignSelf: "flex-start",
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  primaryActionText: {
    color: colors.textOnPrimary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  links: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  externalLink: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  externalText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  services: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  servicesTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
  },
  serviceRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  serviceCopy: { flex: 1, gap: 2 },
  serviceName: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  servicePrice: {
    color: colors.primary,
    fontFamily: fontFamily.semibold,
    fontSize: 12,
  },
  footnote: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
});
