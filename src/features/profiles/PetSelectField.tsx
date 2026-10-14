import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

export type PetOption = {
  label: string;
  value: string;
  icon?: "male" | "female";
};

export function PetSelectField({
  label,
  value,
  options,
  onChange,
  placeholder,
  searchable = false,
  disabled = false,
  error,
}: {
  label: string;
  value: string;
  options: PetOption[];
  onChange: (value: string) => void;
  placeholder: string;
  searchable?: boolean;
  disabled?: boolean;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selectedOption = options.find((option) => option.value === value);
  const filtered = searchable
    ? options.filter((option) =>
        option.label.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : options;

  function close() {
    setOpen(false);
    setQuery("");
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityLabel={`${label}: ${selectedOption?.label ?? (value || placeholder)}`}
        accessibilityRole="button"
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.select, disabled && styles.disabled]}
      >
        {selectedOption?.icon && (
          <Ionicons
            name={selectedOption.icon}
            size={20}
            color={colors.primary}
          />
        )}
        <Text
          style={[styles.selectedText, !value && styles.placeholder]}
          numberOfLines={1}
        >
          {selectedOption?.label ?? (value || placeholder)}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <Modal
        animationType="fade"
        onRequestClose={close}
        transparent
        visible={open}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.backdrop}
        >
          <Pressable
            accessibilityLabel={`Close ${label} choices`}
            accessibilityRole="button"
            onPress={close}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.dialog}>
            <View style={styles.heading}>
              <Text style={styles.title}>Choose {label.toLowerCase()}</Text>
              <Pressable
                accessibilityLabel="Close choices"
                accessibilityRole="button"
                onPress={close}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>
            {searchable && (
              <TextInput
                accessibilityLabel={`Search ${label.toLowerCase()}`}
                autoCapitalize="none"
                onChangeText={setQuery}
                placeholder={`Search ${label.toLowerCase()}`}
                placeholderTextColor={colors.textMuted}
                style={styles.search}
                value={query}
              />
            )}
            <FlatList
              data={filtered}
              keyExtractor={(option) => option.value}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.empty}>
                  No matching options. Clear the search to choose Other or
                  Unknown.
                </Text>
              }
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: value === item.value }}
                  onPress={() => {
                    onChange(item.value);
                    close();
                  }}
                  style={styles.option}
                >
                  {item.icon && (
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={colors.primary}
                    />
                  )}
                  <Text style={styles.optionText}>{item.label}</Text>
                  {value === item.value && (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={colors.primary}
                    />
                  )}
                </Pressable>
              )}
              style={styles.list}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  select: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
  },
  disabled: { opacity: 0.55 },
  selectedText: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  placeholder: { color: colors.textMuted },
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: "rgba(20, 28, 28, 0.45)",
  },
  dialog: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "80%",
    alignSelf: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.modal,
    padding: spacing.lg,
    gap: spacing.md,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  search: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    color: colors.text,
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  list: { flexGrow: 0, flexShrink: 1, maxHeight: 400 },
  option: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  optionText: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  empty: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    paddingVertical: spacing.lg,
  },
});
