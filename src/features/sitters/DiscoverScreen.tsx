import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import type { ListRenderItemInfo } from "react-native";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { useScreenSafeAreaEdges } from "@/components/navigation/useUtilityHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { isBackendConfigured } from "@/lib/backendConfig";
import { useAccountState } from "@/features/roles/useAccountState";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { FilterChip } from "./FilterChip";
import { FilterSheet } from "./FilterSheet";
import { SitterCard } from "./SitterCard";
import type { Sitter } from "./model";
import { useSitterDirectory } from "./SitterDirectoryStore";
import { useSitters } from "./useSitters";

function renderSitter({ item }: ListRenderItemInfo<Sitter>) {
  return <SitterCard sitter={item} />;
}

function ListSeparator() {
  return <View style={styles.separator} />;
}

export function DiscoverScreen({ initialCare }: { initialCare?: string }) {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { user, role, status, navigationMode, error: accountError } = useAccountState();
  const visitor = status === "visitor";
  const [query, setQuery] = useState("");
  const [petType, setPetType] = useState<string | null>(null);
  const [careType, setCareType] = useState<string | null>(initialCare ?? null);
  const [multiPetOnly, setMultiPetOnly] = useState(false);
  const [extendedStayOnly, setExtendedStayOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const allSitters = useSitters();
  const { isReady: directoryReady, error: directoryError, retryLoad: retryDirectory } = useSitterDirectory();

  const sitters = useMemo(() => {
    const term = query.trim().toLowerCase();
    return allSitters.filter((sitter) => {
      const searchable = [
        sitter.name,
        sitter.area,
        sitter.city,
        sitter.experience,
        ...sitter.petTypes,
        ...sitter.careTypes,
      ]
        .join(" ")
        .toLowerCase();
      return (
        (!term || searchable.includes(term)) &&
        (!petType || sitter.petTypes.includes(petType)) &&
        (!careType || sitter.careTypes.includes(careType)) &&
        (!multiPetOnly || sitter.maxPets >= 3) &&
        (!extendedStayOnly || sitter.longStayNights >= 7)
      );
    });
  }, [allSitters, query, petType, careType, multiPetOnly, extendedStayOnly]);

  if (status === "initializing" || status === "resolving-role")
    return <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}><LoadingState label="Restoring your account…" /></SafeAreaView>;

  return (
    <SafeAreaView edges={safeAreaEdges} style={styles.safeArea}>
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={sitters}
        onRefresh={isBackendConfigured ? () => { void retryDirectory(); } : undefined}
        refreshing={isBackendConfigured && !directoryReady}
        ItemSeparatorComponent={ListSeparator}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(sitter) => sitter.id}
        ListEmptyComponent={!directoryReady ? <LoadingState label="Finding sitters…" /> : directoryError && allSitters.length === 0 ? null :
          <EmptyState
            icon={allSitters.length === 0 ? "paw-outline" : "search-outline"}
            title={allSitters.length === 0 ? "No sitters yet" : "No matches yet"}
            description={allSitters.length === 0
              ? isBackendConfigured ? "No sitter has published a listing yet." : "Sitter profiles created on this device will appear here."
              : "Try another area, pet type, or care need."}
            actionLabel={allSitters.length === 0 ? visitor ? user ? "Finish account setup" : "Create an account" : undefined : "Clear search and filters"}
            onAction={allSitters.length === 0
              ? visitor ? () => router.push(user ? "/choose-role" : "/sign-up") : undefined
              : () => {
                setQuery("");
                setPetType(null);
                setCareType(null);
                setMultiPetOnly(false);
                setExtendedStayOnly(false);
              }}
          />
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.eyebrow}>FIND YOUR PET&apos;S PERSON</Text>
            <Text style={styles.title}>Care that feels like a good fit.</Text>
            <Text style={styles.subtitle}>
              {!role
                ? user ? "Browse sitter profiles and shared schedules. Finish account setup when you want to request care." : "Browse sitter profiles and shared schedules. Sign in only when you want to request care."
                : isBackendConfigured
                ? "Browse sitter profiles, shared calendars, and care services. You can send a request to another account."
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
                    accessibilityLabel="Search sitters by name, area, or care need"
                    autoCapitalize="none"
                    onChangeText={setQuery}
                    placeholder="Name, area, or care need"
                    placeholderTextColor={colors.textMuted}
                    style={styles.searchInput}
                    value={query}
                  />
                  <Pressable
                    accessibilityLabel="Open filters"
                    accessibilityRole="button"
                    onPress={() => setFiltersOpen(true)}
                    style={styles.filterButton}
                  >
                    <Ionicons
                      color={colors.primary}
                      name="options-outline"
                      size={22}
                    />
                  </Pressable>
                </View>

                <View style={styles.chips}>
                  <FilterChip
                    label="Dogs"
                    selected={petType === "Dogs"}
                    onPress={() => setPetType(petType === "Dogs" ? null : "Dogs")}
                  />
                  <FilterChip
                    label="Cats"
                    selected={petType === "Cats"}
                    onPress={() => setPetType(petType === "Cats" ? null : "Cats")}
                  />
                  <FilterChip
                    label="Overnight"
                    selected={careType === "Overnight care"}
                    onPress={() =>
                      setCareType(
                        careType === "Overnight care" ? null : "Overnight care",
                      )
                    }
                  />
                  <FilterChip
                    label="3+ pets"
                    selected={multiPetOnly}
                    onPress={() => setMultiPetOnly(!multiPetOnly)}
                  />
                </View>

                <View style={styles.resultsRow}>
                  <Text style={styles.results}>
                    {sitters.length} {sitters.length === 1 ? "sitter" : "sitters"}
                  </Text>
                  <Text style={styles.resultsHint}>
                    Read profiles before planning care
                  </Text>
                </View>
              </>
            ) : null}
          </View>
        }
        renderItem={renderSitter}
      />
      {navigationMode ? <AppTabBar active={navigationMode === "owner" || navigationMode === "visitor" ? "sitters" : null} mode={navigationMode} /> : null}
      <FilterSheet
        visible={filtersOpen}
        petType={petType}
        careType={careType}
        multiPetOnly={multiPetOnly}
        extendedStayOnly={extendedStayOnly}
        onPetTypeChange={setPetType}
        onCareTypeChange={setCareType}
        onMultiPetOnlyChange={setMultiPetOnly}
        onExtendedStayOnlyChange={setExtendedStayOnly}
        onClose={() => setFiltersOpen(false)}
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
    maxWidth: layout.contentMaxWidth,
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
