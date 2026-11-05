import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import type { ListRenderItemInfo } from "react-native";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppTabBar } from "@/components/navigation/AppTabBar";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { BusinessCard } from "./BusinessCard";
import { useBusinessDirectory } from "./BusinessDirectoryStore";
import { useBusinessReviews } from "./BusinessReviewsStore";
import {
  filterBusinesses,
  suggestBusinessCategories,
} from "./filterBusinesses";
import type { BusinessProfile } from "./model";
import type { BusinessServiceCategory } from "./serviceCategories";
import { useBusinesses } from "./useBusinesses";
import { isBackendConfigured } from "@/lib/backendConfig";
import { useRole } from "@/features/roles/RoleStore";

function renderBusiness({ item }: ListRenderItemInfo<BusinessProfile>) {
  return <BusinessCard business={item} />;
}

function ListSeparator() {
  return <View style={styles.separator} />;
}

export function StoresScreen() {
  const { role } = useRole();
  const visitor = role === null;
  const businesses = useBusinesses();
  const { isReady: directoryReady, error: directoryError, retryLoad: retryDirectory } = useBusinessDirectory();
  const { error, retryLoad } = useBusinessReviews();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<BusinessServiceCategory | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const results = useMemo(
    () => filterBusinesses(businesses, query, selectedCategory),
    [businesses, query, selectedCategory],
  );
  const suggestions = useMemo(() => suggestBusinessCategories(query), [query]);
  const hasSearch =
    businesses.length > 0 &&
    (query.trim().length > 0 || selectedCategory !== null);

  function clearSearch() {
    setQuery("");
    setSelectedCategory(null);
  }

  function selectCategory(category: BusinessServiceCategory, label: string) {
    setQuery(label);
    setSelectedCategory(category);
    setSearchFocused(false);
    Keyboard.dismiss();
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={results}
        onRefresh={isBackendConfigured && !visitor ? () => { void Promise.all([retryDirectory(), retryLoad()]); } : undefined}
        refreshing={isBackendConfigured && !visitor && !directoryReady}
        keyExtractor={(business) => business.id}
        keyboardShouldPersistTaps="always"
        ItemSeparatorComponent={ListSeparator}
        ListHeaderComponent={
          <View>
            <Text style={styles.eyebrow}>EXPLORE PET BUSINESSES</Text>
            <Text style={styles.title}>Stores</Text>
            <Text style={styles.subtitle}>
              {visitor
                ? "Explore sample pet businesses. Sign in to see current member listings."
                : isBackendConfigured
                ? "Browse business profiles shared by Petsy members. Pictures are available only on the owner's device for now."
                : businesses.length
                ? "Explore sample pet businesses and profiles created on this device."
                : "Business profiles created on this device will appear here."}
            </Text>
            {directoryError ? <View style={styles.reviewError}>
              <Text accessibilityRole="alert" style={styles.errorText}>{directoryError}</Text>
              <PrimaryButton label="Retry businesses" onPress={() => { void retryDirectory(); }} />
            </View> : null}

            {businesses.length > 0 ? (
              <>
            <View style={styles.searchBar}>
              <Ionicons
                name="search-outline"
                size={20}
                color={colors.textMuted}
              />
              <TextInput
                accessibilityLabel="Search businesses or service categories"
                autoCapitalize="none"
                autoCorrect={false}
                onBlur={() => setSearchFocused(false)}
                onChangeText={(value) => {
                  setQuery(value);
                  setSelectedCategory(null);
                }}
                onFocus={() => setSearchFocused(true)}
                onSubmitEditing={() => {
                  setSearchFocused(false);
                  Keyboard.dismiss();
                }}
                placeholder="Search businesses or service categories"
                placeholderTextColor={colors.textMuted}
                returnKeyType="search"
                style={styles.searchInput}
                value={query}
              />
              {query ? (
                <Pressable
                  accessibilityLabel="Clear business search"
                  accessibilityRole="button"
                  onPress={clearSearch}
                  style={styles.clearSearch}
                >
                  <Ionicons name="close" size={20} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {searchFocused && suggestions.length > 0 ? (
              <ScrollView
                accessibilityLabel="Service category suggestions"
                keyboardShouldPersistTaps="always"
                nestedScrollEnabled
                style={styles.suggestions}
              >
                {suggestions.map((option) => (
                  <Pressable
                    accessibilityLabel={`Search ${option.label}`}
                    accessibilityRole="button"
                    key={option.id}
                    onPress={() => selectCategory(option.id, option.label)}
                    style={({ pressed }) => [
                      styles.suggestion,
                      pressed && styles.suggestionPressed,
                    ]}
                  >
                    <Text style={styles.suggestionText}>{option.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            <Text style={styles.results}>
              {results.length}{" "}
              {results.length === 1 ? "business" : "businesses"}
            </Text>
              </>
            ) : null}
            {error ? (
              <View style={styles.reviewError}>
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {error}
                </Text>
                <PrimaryButton
                  label="Retry reviews"
                  onPress={() => {
                    void retryLoad();
                  }}
                />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={!directoryReady ? <ActivityIndicator color={colors.primary} /> :
          <View style={styles.empty}>
            <Ionicons
              name={hasSearch ? "search-outline" : "storefront-outline"}
              size={28}
              color={colors.primary}
            />
            <Text style={styles.emptyTitle}>
              {hasSearch ? "No matching businesses" : "No pet businesses yet"}
            </Text>
            <Text style={styles.emptyText}>
              {hasSearch
                ? "Try another business name or service category."
                : isBackendConfigured ? "No business has published a profile yet." : "Create a pet business profile to add your first listing."}
            </Text>
            {hasSearch ? (
              <View style={styles.clearSearchButton}>
                <PrimaryButton label="Clear search" onPress={clearSearch} />
              </View>
            ) : (
              <View style={styles.clearSearchButton}>
                <PrimaryButton
                  label="Set up a business"
                  onPress={() => router.push("/choose-role")}
                />
              </View>
            )}
          </View>
        }
        renderItem={renderBusiness}
      />
      <AppTabBar active="stores" mode={visitor ? "visitor" : "owner"} />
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
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 29,
    marginTop: spacing.sm,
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
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.xxl,
    paddingLeft: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 50,
    paddingVertical: 0,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  clearSearch: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  suggestions: {
    maxHeight: 240,
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
  },
  suggestion: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestionPressed: { backgroundColor: colors.background },
  suggestionText: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  results: {
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 14,
  },
  separator: { height: spacing.md },
  empty: {
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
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
  clearSearchButton: { width: "100%" },
  reviewError: { gap: spacing.sm, marginBottom: spacing.md },
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
});
