import DateTimePicker from "@react-native-community/datetimepicker";
import { Platform } from "react-native";

import { colors } from "@/styles/global";

import { minuteOf } from "./timeSlots";

export function TimeWheelPicker({
  value,
  onChange,
  onDone,
}: {
  value: string;
  onChange: (value: string) => void;
  onDone?: () => void;
}) {
  const date = new Date(
    2020,
    0,
    1,
    Math.floor(minuteOf(value) / 60),
    minuteOf(value) % 60,
  );
  return (
    <DateTimePicker
      value={date}
      mode="time"
      display="spinner"
      is24Hour={false}
      locale="en_US"
      themeVariant="light"
      textColor={colors.text}
      minuteInterval={1}
      onChange={(_, selected) => {
        if (selected)
          onChange(
            `${String(selected.getHours()).padStart(2, "0")}:${String(selected.getMinutes()).padStart(2, "0")}`,
          );
        if (Platform.OS === "android") onDone?.();
      }}
    />
  );
}
