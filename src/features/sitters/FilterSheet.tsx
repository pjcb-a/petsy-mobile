import Ionicons from "@expo/vector-icons/Ionicons";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily } from "@/styles/global";

import { FilterChip } from "./FilterChip";

type FilterSheetProps = {
  visible: boolean;
  petType: string | null;
  careType: string | null;
  multiPetOnly: boolean;
  extendedStayOnly: boolean;
  onPetTypeChange: (value: string | null) => void;
  onCareTypeChange: (value: string | null) => void;
  onMultiPetOnlyChange: (value: boolean) => void;
  onExtendedStayOnlyChange: (value: boolean) => void;
  onClose: () => void;
};

export function FilterSheet({
  visible,
  petType,
  careType,
  multiPetOnly,
  extendedStayOnly,
  onPetTypeChange,
  onCareTypeChange,
  onMultiPetOnlyChange,
  onExtendedStayOnlyChange,
  onClose,
}: FilterSheetProps) {
  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Close filters"
          onPress={onClose}
          style={styles.backdrop}
        />
        <SafeAreaView edges={["bottom"]} style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Filters</Text>
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                style={styles.clearButton}
                onPress={() => {
                  onPetTypeChange(null);
                  onCareTypeChange(null);
                  onMultiPetOnlyChange(false);
                  onExtendedStayOnlyChange(false);
                }}
              >
                <Text style={styles.clear}>Clear all</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="Close filters"
                accessibilityRole="button"
                onPress={onClose}
                style={styles.close}
              >
                <Ionicons color={colors.text} name="close" size={22} />
              </Pressable>
            </View>
          </View>

          <Text style={styles.groupLabel}>PET TYPE</Text>
          <View style={styles.chips}>
            {(["Dogs", "Cats"] as const).map((option) => (
              <FilterChip
                key={option}
                label={option}
                selected={petType === option}
                onPress={() =>
                  onPetTypeChange(petType === option ? null : option)
                }
              />
            ))}
          </View>

          <Text style={styles.groupLabel}>CARE TYPE</Text>
          <View style={styles.chips}>
            {(["Drop-in visits", "Dog walking", "Overnight care"] as const).map(
              (option) => (
                <FilterChip
                  key={option}
                  label={option}
                  selected={careType === option}
                  onPress={() =>
                    onCareTypeChange(careType === option ? null : option)
                  }
                />
              ),
            )}
          </View>

          <Text style={styles.groupLabel}>HOUSEHOLD & STAY</Text>
          <View style={styles.chips}>
            <FilterChip
              label="3+ pets"
              selected={multiPetOnly}
              onPress={() => onMultiPetOnlyChange(!multiPetOnly)}
            />
            <FilterChip
              label="7+ nights"
              selected={extendedStayOnly}
              onPress={() => onExtendedStayOnlyChange(!extendedStayOnly)}
            />
          </View>

          <View style={styles.apply}>
            <PrimaryButton label="Show sitters" onPress={onClose} />
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.text,
    opacity: 0.4,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  title: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 18 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  clearButton: { minHeight: 44, justifyContent: "center" },
  clear: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  groupLabel: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 12,
    marginBottom: 8,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 },
  apply: { marginBottom: 12 },
});
