import type { CalendarProps } from "react-native-calendars";

import { colors, fontFamily } from "@/styles/global";

export const calendarTheme: NonNullable<CalendarProps["theme"]> = {
  backgroundColor: colors.surface,
  calendarBackground: colors.surface,
  dayTextColor: colors.text,
  monthTextColor: colors.text,
  textSectionTitleColor: colors.textMuted,
  textDisabledColor: colors.borderStrong,
  selectedDayBackgroundColor: colors.primary,
  selectedDayTextColor: colors.textOnPrimary,
  todayTextColor: colors.primary,
  arrowColor: colors.primary,
  disabledArrowColor: colors.borderStrong,
  textDayFontFamily: fontFamily.bold,
  textDayHeaderFontFamily: fontFamily.bold,
  textMonthFontFamily: fontFamily.extrabold,
  textDayFontSize: 13,
  textDayHeaderFontSize: 11,
  textMonthFontSize: 15,
};
