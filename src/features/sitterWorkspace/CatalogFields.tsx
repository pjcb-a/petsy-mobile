import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { parsePesos, pesosText, type Basis, type Price, type PriceMethod } from "./catalogTypes";

export type PriceDraft = { method: PriceMethod | "unconfigured"; first: string; second: string;
  advertisedBasis: Basis[] | null; chargeBasis: Basis[] | null };

export const basisChoices: { label: string; value: Basis[] | null }[] = [
  { label: "Unresolved", value: null }, { label: "Per pet", value: ["pet"] },
  { label: "Per hour", value: ["hour"] }, { label: "Per pet + hour", value: ["pet", "hour"] },
  { label: "Per visit", value: ["visit"] }, { label: "Per pet + visit", value: ["pet", "visit"] },
  { label: "Per night", value: ["night"] }, { label: "Per pet + night", value: ["pet", "night"] },
  { label: "Per day", value: ["day"] }, { label: "Per pet + day", value: ["pet", "day"] },
  { label: "Fixed charge", value: ["booking"] },
];

export function draftFromPrice(price: Price | null, advertisedBasis: Basis[] | null,
  chargeBasis: Basis[] | null): PriceDraft {
  return { method: price?.method ?? "unconfigured",
    first: price?.method === "fixed" ? pesosText(price.amountCentavos)
      : price?.method === "starting" ? pesosText(price.fromCentavos)
        : price?.method === "range" ? pesosText(price.minCentavos) : "",
    second: price?.method === "range" ? pesosText(price.maxCentavos) : "",
    advertisedBasis, chargeBasis };
}

export function priceFromDraft(draft: PriceDraft): Price | null | "invalid" {
  if (draft.method === "unconfigured") return null;
  if (draft.method === "quotation") return { method: "quotation" };
  const first = parsePesos(draft.first);
  if (first === null) return "invalid";
  if (draft.method === "fixed") return { method: "fixed", amountCentavos: first };
  if (draft.method === "starting") return { method: "starting", fromCentavos: first };
  const second = parsePesos(draft.second);
  return second === null || second < first ? "invalid" :
    { method: "range", minCentavos: first, maxCentavos: second };
}

export function ChoiceRow<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly { label: string; value: T }[];
  value: T; onChange: (value: T) => void;
}) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>
    <View style={styles.choices}>{options.map((option) => <Pressable key={option.value}
      accessibilityRole="button" accessibilityState={{ selected: value === option.value }}
      onPress={() => onChange(option.value)}
      style={[styles.choice, value === option.value && styles.selected]}>
      <Text style={styles.choiceText}>{option.label}</Text>
    </Pressable>)}</View>
  </View>;
}

export function TextField({ label, value, onChange, placeholder, multiline = false, keyboardType }: {
  label: string; value: string; onChange: (value: string) => void;
  placeholder?: string; multiline?: boolean; keyboardType?: "decimal-pad" | "number-pad";
}) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
      placeholder={placeholder} multiline={multiline} keyboardType={keyboardType}
      style={[styles.input, multiline && styles.multiline]} />
  </View>;
}

export function PricingFields({ draft, onChange, label = "Advertised pricing" }: {
  draft: PriceDraft; onChange: (next: PriceDraft) => void; label?: string;
}) {
  const set = (patch: Partial<PriceDraft>) => onChange({ ...draft, ...patch });
  return <View style={styles.group}>
    <ChoiceRow label={label} value={draft.method} onChange={(method) =>
      set({ method, advertisedBasis: method === "quotation" || method === "unconfigured" ? null : draft.advertisedBasis,
        chargeBasis: method === "unconfigured" ? null : draft.chargeBasis })}
      options={[{ label: "Unconfigured", value: "unconfigured" },
        { label: "Fixed", value: "fixed" }, { label: "Starting", value: "starting" },
        { label: "Range", value: "range" }, { label: "Quote", value: "quotation" }]} />
    {draft.method !== "quotation" && draft.method !== "unconfigured" ? <>
      <TextField label={draft.method === "range" ? "Minimum advertised price (PHP)"
        : draft.method === "starting" ? "Starting advertised price (PHP)" : "Advertised price (PHP)"}
        value={draft.first} onChange={(first) => set({ first })} keyboardType="decimal-pad" />
      {draft.method === "range" ? <TextField label="Maximum advertised price (PHP)"
        value={draft.second} onChange={(second) => set({ second })} keyboardType="decimal-pad" /> : null}
      <BasisChoices label="Advertised billing unit" value={draft.advertisedBasis}
        onChange={(advertisedBasis) => set({ advertisedBasis })} />
    </> : null}
    {draft.method !== "unconfigured" ? <BasisChoices label="Confirmed charge basis"
      value={draft.chargeBasis} onChange={(chargeBasis) => set({ chargeBasis })} /> : null}
    {draft.chargeBasis === null && draft.method !== "unconfigured" && draft.method !== "quotation" ?
      <Text style={styles.hint}>Charge basis unresolved. This cannot become an active priced offering.</Text> : null}
  </View>;
}

export function BasisChoices({ label, value, onChange }: {
  label: string; value: Basis[] | null; onChange: (value: Basis[] | null) => void;
}) {
  const [focused, setFocused] = useState<string | null>(null);
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>
    <View style={styles.choices}>{basisChoices.map((option) => <Pressable key={option.label}
      accessibilityRole="button"
      accessibilityState={{ selected: JSON.stringify(value) === JSON.stringify(option.value) }}
      onPress={() => onChange(option.value)}
      onFocus={() => setFocused(option.label)} onBlur={() => setFocused((current) => current === option.label ? null : current)}
      style={[styles.choice, JSON.stringify(value) === JSON.stringify(option.value) && styles.selected,
        focused === option.label && styles.focused]}>
      <Text style={styles.choiceText}>{option.label}</Text>
    </Pressable>)}</View>
  </View>;
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs }, group: { gap: spacing.md },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.input, paddingHorizontal: spacing.md, color: colors.text,
    backgroundColor: colors.surface, fontFamily: fontFamily.regular },
  multiline: { minHeight: 90, textAlignVertical: "top", paddingTop: spacing.md },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  choice: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: layout.minimumTouchTarget, justifyContent: "center" },
  selected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  focused: { borderWidth: 2, borderColor: colors.focus },
  choiceText: { color: colors.text, fontFamily: fontFamily.semibold, fontSize: 13 },
  hint: { color: colors.warning, fontFamily: fontFamily.regular, fontSize: 13 },
});
