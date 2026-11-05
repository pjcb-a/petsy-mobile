import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import type { ListRenderItemInfo } from "react-native";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { isBackendConfigured } from "@/lib/backendConfig";
import { useRole } from "@/features/roles/RoleStore";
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
  const { role } = useRole();
  const visitor = role === null;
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

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={sitters}
        onRefresh={isBackendConfigured && !visitor ? () => { void retryDirectory(); } : undefined}
        refreshing={isBackendConfigured && !visitor && !directoryReady}
        ItemSeparatorComponent={ListSeparator}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(sitter) => sitter.id}
        ListEmptyComponent={!directoryReady ? <ActivityIndicator color={colors.primary} /> : directoryError && allSitters.length === 0 ? null :
          <View style={styles.emptyCard}>
            <Ionicons color={colors.primary} name="search-outline" size={28} />
            <Text style={styles.emptyTitle}>
              {allSitters.length === 0 ? "No sitters yet" : "No matches yet"}
            </Text>
            <Text style={styles.emptyText}>
              {allSitters.length === 0
                ? isBackendConfigured ? "No sitter has published a listing yet." : "Sitter profiles created on this device will appear here."
                : "Try another area, pet type, or care need."}
            </Text>
            {allSitters.length === 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/choose-role")}
                style={styles.emptyAction}
              >
                <Text style={styles.emptyActionText}>Set up sitter profile</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setQuery("");
                  setPetType(null);
                  setCareType(null);
                  setMultiPetOnly(false);
                  setExtendedStayOnly(false);
                }}
                style={styles.emptyAction}
              >
                <Text style={styles.emptyActionText}>Clear search and filters</Text>
              </Pressable>
            )}
          </View>
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.eyebrow}>FIND YOUR PET&apos;S PERSON</Text>
            <Text style={styles.title}>Care that feels like a good fit.</Text>
            <Text style={styles.subtitle}>
              {visitor
                ? "Explore sample sitter profiles. Sign in to see current listings and send a request."
                : isBackendConfigured
                ? "Browse sitter profiles, shared calendars, and care services. You can send a request to another account."
                : "Explore sample sitter profiles and their care services."}
            </Text>
            {directoryError ? <View style={styles.emptyCard}>
              <Text accessibilityRole="alert" style={styles.emptyText}>{directoryError}</Text>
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
      <AppTabBar active="sitters" mode={visitor ? "visitor" : "owner"} />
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
  emptyCard: {
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.xxl,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 16,
  },
  emptyText: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    textAlign: "center",
  },
  emptyAction: {
    minHeight: layout.minimumTouchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    backgroundColor: colors.primarySoft,
  },
  emptyActionText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
    textAlign: "center",
  },
});
