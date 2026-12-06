import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { ChoiceRow, PricingFields, TextField, draftFromPrice, priceFromDraft } from "./CatalogFields";
import type { CatalogAddOn, CatalogService } from "./catalogTypes";

export function AddOnEditor({ initial, services, onSave, onCancel }: {
  initial: CatalogAddOn; services: CatalogService[];
  onSave: (addOn: CatalogAddOn) => Promise<void>; onCancel: () => void;
}) {
  const [addOn, setAddOn] = useState(initial);
  const [priceDraft, setPriceDraft] = useState(() =>
    draftFromPrice(initial.advertisedPrice, initial.advertisedBasis, initial.chargeBasis));
  const [minQuantity, setMinQuantity] = useState(initial.quantityLimit?.min.toString() ?? "");
  const [maxQuantity, setMaxQuantity] = useState(initial.quantityLimit?.max.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (patch: Partial<CatalogAddOn>) => setAddOn((current) => ({ ...current, ...patch }));

  async function save() {
    setError("");
    const price = priceFromDraft(priceDraft);
    if (price === "invalid") { setError("Enter a valid advertised add-on price or range."); return; }
    if (addOn.active && (!price || !addOn.serviceIds.length ||
        (price.method !== "quotation" && !priceDraft.chargeBasis))) {
      setError("An active add-on needs a price, charge basis when priced, and at least one applicable service.");
      return;
    }
    let quantityLimit: CatalogAddOn["quantityLimit"] = null;
    if (minQuantity.trim() || maxQuantity.trim()) {
      const min = Number(minQuantity), max = Number(maxQuantity);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 1 || min > max) {
        setError("Quantity limits need whole numbers with a maximum at least as high as the minimum.");
        return;
      }
      quantityLimit = { min, max };
    }
    if (addOn.kind === "overtime" && priceDraft.chargeBasis && !priceDraft.chargeBasis.includes("hour")) {
      setError("Overtime must use an hourly charge basis."); return;
    }
    setBusy(true);
    try {
      await onSave({ ...addOn, advertisedPrice: price,
        advertisedBasis: price?.method === "quotation" ? null : priceDraft.advertisedBasis,
        chargeBasis: priceDraft.chargeBasis, quantityLimit });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Add-on could not be saved."); }
    finally { setBusy(false); }
  }

  return <View style={styles.card}>
    <Text style={styles.heading}>{initial.name || "New add-on"}</Text>
    <TextField label="Add-on name" value={addOn.name} onChange={(name) => set({ name })} />
    <TextField label="Description" value={addOn.description}
      onChange={(description) => set({ description })} multiline />
    <ChoiceRow label="Add-on type" value={addOn.kind}
      onChange={(kind) => set({ kind })} options={[
        { label: "Standard", value: "standard" }, { label: "Overtime", value: "overtime" }]} />
    <PricingFields draft={priceDraft} onChange={setPriceDraft} />
    {addOn.kind === "overtime" ? <Text style={styles.help}>
      Overtime is an additional hourly charge. Owners must choose it explicitly; Petsy does not add it automatically.
    </Text> : null}
    <Text style={styles.label}>Applicable services</Text>
    <Text style={styles.help}>No services selected means this add-on is unavailable.</Text>
    <View style={styles.choices}>{services.map((service) => {
      const selected = addOn.serviceIds.includes(service.id);
      return <Pressable key={service.id} accessibilityRole="button" accessibilityState={{ selected }}
        onPress={() => set({ serviceIds: selected
          ? addOn.serviceIds.filter((id) => id !== service.id)
          : [...addOn.serviceIds, service.id] })}
        style={[styles.chip, selected && styles.selected]}>
        <Text style={styles.chipText}>{service.name}</Text>
      </Pressable>;
    })}</View>
    <TextField label="Geographic restriction (optional)" value={addOn.coverageRestriction ?? ""}
      onChange={(value) => set({ coverageRestriction: value.trim() || null })} />
    <TextField label="Minimum quantity (optional)" value={minQuantity}
      onChange={setMinQuantity} keyboardType="number-pad" />
    <TextField label="Maximum quantity (optional)" value={maxQuantity}
      onChange={setMaxQuantity} keyboardType="number-pad" />
    <ChoiceRow label="Add-on status" value={addOn.active ? "active" : "inactive"}
      onChange={(status) => set({ active: status === "active" })}
      options={[{ label: "Inactive", value: "inactive" }, { label: "Active", value: "active" }]} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <PrimaryButton label="Review add-on changes" onPress={() => { void save(); }} busy={busy} />
    <Pressable accessibilityRole="button" onPress={onCancel}><Text style={styles.link}>Cancel</Text></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  heading: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 19 },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13 },
  error: { color: colors.error, fontFamily: fontFamily.semibold },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14, paddingVertical: spacing.xs },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: { borderColor: colors.borderStrong, borderWidth: 1, borderRadius: radius.pill,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { color: colors.text, fontFamily: fontFamily.semibold },
});
