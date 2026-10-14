import { Host, Picker, Row, Spacer } from "@expo/ui";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Calendar } from "react-native-calendars";

import { calendarTheme } from "@/features/availability/calendarTheme";
import {
  isValidIsoDate,
  readableDate,
  todayIso,
} from "@/features/availability/dates";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

const FIRST_YEAR = 1900;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function BirthdayPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (date: string) => void;
}) {
  const today = todayIso();
  const [todayYear, todayMonth] = today.split("-").map(Number);
  const [visible, setVisible] = useState(false);
  const [year, setYear] = useState(todayYear);
  const [month, setMonth] = useState(todayMonth);
  const calendarMonth = `${year}-${String(month).padStart(2, "0")}-01`;

  function open() {
    const selected = isValidIsoDate(value) && value <= today ? value : today;
    const [selectedYear, selectedMonth] = selected.split("-").map(Number);
    setYear(selectedYear);
    setMonth(selectedMonth);
    setVisible(true);
  }

  return (
    <>
      <Pressable
        accessibilityLabel="Choose pet birthday"
        accessibilityRole="button"
        onPress={open}
        style={styles.fieldButton}
      >
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        <Text style={[styles.fieldText, !value && styles.placeholder]}>
          {value ? readableDate(value) : "Choose birthday"}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      <Modal
        animationType="fade"
        onRequestClose={() => setVisible(false)}
        transparent
        visible={visible}
      >
        <View style={styles.backdrop}>
          <Pressable
            accessibilityLabel="Close birthday calendar"
            accessibilityRole="button"
            onPress={() => setVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.dialog}>
            <View style={styles.heading}>
              <Text style={styles.title}>Choose birthday</Text>
              <Pressable
                accessibilityLabel="Close birthday calendar"
                accessibilityRole="button"
                onPress={() => setVisible(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.help}>
                Choose a year and month, then tap the day.
              </Text>
              <View style={styles.pickerFields}>
                <View style={styles.pickerField}>
                  <Text style={styles.pickerLabel}>Year</Text>
                  <View style={styles.pickerControl}>
                    <Host
                      matchContents={{ vertical: true }}
                      colorScheme="light"
                      style={styles.pickerHost}
                    >
                      <Row alignment="center" style={styles.pickerContent}>
                        <Picker
                          selectedValue={String(year)}
                          onValueChange={(value) => {
                            const nextYear = Number(value);
                            setYear(nextYear);
                            if (nextYear === todayYear)
                              setMonth((current) =>
                                Math.min(current, todayMonth),
                              );
                          }}
                        >
                          {Array.from(
                            { length: todayYear - FIRST_YEAR + 1 },
                            (_, index) => todayYear - index,
                          ).map((option) => (
                            <Picker.Item
                              key={option}
                              label={String(option)}
                              value={String(option)}
                            />
                          ))}
                        </Picker>
                        <Spacer flexible />
                      </Row>
                    </Host>
                  </View>
                </View>
                <View style={styles.pickerField}>
                  <Text style={styles.pickerLabel}>Month</Text>
                  <View style={styles.pickerControl}>
                    <Host
                      matchContents={{ vertical: true }}
                      colorScheme="light"
                      style={styles.pickerHost}
                    >
                      <Row alignment="center" style={styles.pickerContent}>
                        <Picker
                          selectedValue={String(month)}
                          onValueChange={(value) => setMonth(Number(value))}
                        >
                          {MONTHS.slice(
                            0,
                            year === todayYear ? todayMonth : 12,
                          ).map((label, index) => (
                            <Picker.Item
                              key={label}
                              label={label}
                              value={String(index + 1)}
                            />
                          ))}
                        </Picker>
                        <Spacer flexible />
                      </Row>
                    </Host>
                  </View>
                </View>
              </View>
              <Calendar
                initialDate={calendarMonth}
                minDate={`${FIRST_YEAR}-01-01`}
                maxDate={today}
                markedDates={
                  value
                    ? {
                        [value]: {
                          selected: true,
                          selectedColor: colors.primary,
                        },
                      }
                    : {}
                }
                onDayPress={(day) => {
                  if (day.dateString > today) return;
                  onChange(day.dateString);
                  setVisible(false);
                }}
                onMonthChange={(date) => {
                  setYear(date.year);
                  setMonth(date.month);
                }}
                disableArrowLeft={year === FIRST_YEAR && month === 1}
                disableArrowRight={year === todayYear && month === todayMonth}
                disableAllTouchEventsForDisabledDays
                hideExtraDays
                theme={calendarTheme}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fieldButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
  },
  fieldText: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  placeholder: { color: colors.textMuted },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: "rgba(20, 28, 28, 0.45)",
  },
  dialog: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "85%",
    alignSelf: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.modal,
    padding: spacing.lg,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 20 },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { gap: spacing.md, paddingBottom: spacing.sm },
  help: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  pickerFields: { gap: spacing.md },
  pickerField: { gap: spacing.xs },
  pickerLabel: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 12,
  },
  pickerControl: {
    minHeight: 48,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
  },
  pickerHost: { width: "100%" },
  pickerContent: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});
