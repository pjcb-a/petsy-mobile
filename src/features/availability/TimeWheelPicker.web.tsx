import { createElement } from "react";

// The browser's time input is the web equivalent of the system time control.
export function TimeWheelPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
  onDone?: () => void;
}) {
  return createElement("input", {
    type: "time",
    value,
    onChange: (event: { target: { value: string } }) =>
      onChange(event.target.value),
    style: { width: "100%", minHeight: 48, fontSize: 18 },
    "aria-label": "Select time",
  });
}
