import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { isBackendConfigured } from "@/lib/backendConfig";
import { useAccountState } from "@/features/roles/useAccountState";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { FilterChip } from "./FilterChip";
import { SitterCard } from "./SitterCard";
import { petNannyProviderId } from "./petNannyBranding";
import { useSitterDirectory } from "./SitterDirectoryStore";

function ListSeparator() {
  return <View style={styles.separator} />;
}

export function DiscoverScreen({ initialCare }: { initialCare?: string }) {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { user, role, status, error: accountError } = useAccountState();
  const visitor = status === "visitor";
  const [query, setQuery] = useState("");
  const [careType, setCareType] = useState<string | null>(initialCare ?? null);
  const { publicSitters: allSitters, isReady: directoryReady, error: directoryError,
    retryLoad: retryDirectory } = useSitterDirectory();
  const careOptions = useMemo(() => [...new Set(allSitters.flatMap((sitter) => sitter.careTypes))].sort()
    .slice(0, 6), [allSitters]);

  const sitters = useMemo(() => {
    const term = query.trim().toLowerCase();
    return allSitters.filter((sitter) => {
      const searchable = [
        sitter.name,
        sitter.area,
        sitter.city,
        sitter.experience,
        sitter.providerClassification,
        ...(sitter.providerClassification === "independent" ? sitter.petTypes : []),
        ...sitter.careTypes,
      ]
        .join(" ")
        .toLowerCase();
      return (
        (!term || searchable.includes(term)) &&
        (!careType || sitter.careTypes.includes(careType))
      );
    });
  }, [allSitters, query, careType]);
  const featured = !query.trim() && !careType && petNannyProviderId
    ? sitters.find((sitter) => sitter.id === petNannyProviderId && sitter.providerClassification === "organization"
      && sitter.partnershipStatus === "active_partner") : undefined;
  const results = featured ? sitters.filter((sitter) => sitter.id !== featured.id) : sitters;

  if (status === "initializing" || status === "resolving-role")
    return <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}><LoadingState label="Restoring your account…" /></SafeAreaView>;

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <FlatList
        key={wide ? "wide" : "narrow"}
        style={styles.list}
        contentContainerStyle={styles.content}
        data={results}
        numColumns={wide ? 2 : 1}
        columnWrapperStyle={wide ? styles.columns : undefined}
        onRefresh={isBackendConfigured ? () => { void retryDirectory(); } : undefined}
        refreshing={isBackendConfigured && !directoryReady}
        ItemSeparatorComponent={ListSeparator}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(sitter) => sitter.id}
        ListEmptyComponent={featured ? null : !directoryReady ? <LoadingState label="Finding sitters…" /> : directoryError && allSitters.length === 0 ? null :
          <EmptyState
            icon={allSitters.length === 0 ? "paw-outline" : "search-outline"}
            title={allSitters.length === 0 ? "No sitters yet" : "No matches yet"}
            description={allSitters.length === 0
              ? isBackendConfigured ? "No sitter has published a listing yet." : "Sitter profiles created on this device will appear here."
              : "Try another name, area, or service."}
            actionLabel={allSitters.length === 0 ? visitor ? user ? "Finish account setup" : "Create an account" : undefined : "Clear search and filters"}
            onAction={allSitters.length === 0
              ? visitor ? () => router.push(user ? "/choose-role" : "/sign-up") : undefined
              : () => {
                setQuery("");
                setCareType(null);
              }}
          />
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.eyebrow}>FIND PET CARE</Text>
            <Text style={styles.title}>Care that feels like a good fit.</Text>
            <Text style={styles.subtitle}>
              {!role
                ? user ? "Browse provider profiles and services. Finish account setup when you want to request care." : "Browse provider profiles and services. Sign in only when you want to request care."
                : isBackendConfigured
                ? "Browse independent sitters and pet sitting organizations. Review each provider's services before requesting care."
                : "Browse sitter profiles and their care services."}
            </Text>
            {accountError ? <View style={styles.errorCard}><Text accessibilityRole="alert" style={styles.errorText}>{accountError}</Text></View> : null}
            {directoryError ? <View style={styles.errorCard}>
              <Text accessibilityRole="alert" style={styles.errorText}>{directoryError}</Text>
              <PrimaryButton label="Retry sitters" onPress={() => { void retryDirectory(); }} />
            </View> : null}

            {allSitters.length > 0 ? (
              <>
                <View style={styles.searchBar}>
                  <Ionicons
                    color={colors.textMuted}
                    name="search-outline"
                    size={20}
                  />
                  <TextInput
                    accessibilityLabel="Search providers by name, area, or service"
                    autoCapitalize="none"
                    onChangeText={setQuery}
                    placeholder="Name, area, or service"
                    placeholderTextColor={colors.textMuted}
                    style={styles.searchInput}
                    value={query}
                  />
                </View>

                <View style={styles.chips}>
                  <FilterChip label="All services" selected={!careType} onPress={() => setCareType(null)} />
                  {careOptions.map((care) => <FilterChip key={care} label={care}
                    selected={careType === care} onPress={() => setCareType(careType === care ? null : care)} />)}
                  {careType && !careOptions.includes(careType) ? <FilterChip label={careType} selected
                    onPress={() => setCareType(null)} /> : null}
                </View>

                <View style={styles.resultsRow}>
                  <Text style={styles.results}>
                    {sitters.length} {sitters.length === 1 ? "provider" : "providers"}
                  </Text>
                  <Text style={styles.resultsHint}>
                    Read profiles before planning care
                  </Text>
                </View>
              </>
            ) : null}
            {featured ? <View style={styles.featured}>
              <Text style={styles.featuredEyebrow}>PRIMARY PET SITTING PARTNER</Text>
              <Text style={styles.featuredTitle}>Meet {featured.name}</Text>
              <Text style={styles.subtitle}>Explore its provider profile, current services, and advertised rates on Petsy. Individual sitter assignment is handled by the organization.</Text>
              <SitterCard sitter={featured} />
            </View> : null}
          </View>
        }
        renderItem={({ item }) => <View style={styles.resultCard}><SitterCard sitter={item} /></View>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 1200,
    alignSelf: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: layout.floatingNavClearance,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 29,
    lineHeight: 34,
    letterSpacing: -0.8,
    maxWidth: 320,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.sm,
  },
  searchBar: {
    minHeight: 52,
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: radius.input,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingLeft: spacing.md,
    marginTop: spacing.xxl,
  },
  columns: { gap: spacing.md },
  resultCard: { flex: 1, minWidth: 0 },
  featured: { gap: spacing.sm, marginTop: spacing.xxl, marginBottom: spacing.xxl,
    padding: spacing.xl, borderRadius: radius.modal, backgroundColor: colors.primarySoft },
  featuredEyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11, letterSpacing: 1 },
  featuredTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 23 },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 50,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    paddingVertical: 0,
  },
  filterButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  resultsRow: {
    gap: spacing.xs,
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  results: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 14,
  },
  resultsHint: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
  },
  separator: { height: spacing.md },
  errorCard: {
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.xxl,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    textAlign: "center",
  },
});
