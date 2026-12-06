import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { ProfileImage } from "@/features/profiles/ProfileImage";
import { pickProfileImage } from "@/features/profiles/pickProfileImage";
import { signedProviderProfileImageUrl, uploadProviderProfileImage } from "@/features/profiles/providerProfileImageStorage";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { BasisChoices, ChoiceRow, PricingFields, TextField, draftFromPrice,
  priceFromDraft, type PriceDraft } from "./CatalogFields";
import { parsePesos, type Basis, type CatalogService, type Duration, type SizeFee,
  type SizePolicy } from "./catalogTypes";

const durationUnits = ["minute", "hour", "day", "night"] as const;
const feeStates = [
  { label: "Unconfigured", value: "unconfigured" },
  { label: "Not applicable", value: "not_applicable" },
  { label: "Configured", value: "configured" },
] as const;

export function ServiceEditor({ initial, accountId, dogPolicy, onSave, onCancel }: {
  initial: CatalogService; accountId: string; dogPolicy: SizePolicy | null;
  onSave: (service: CatalogService) => Promise<void>; onCancel: () => void;
}) {
  const configuredDogFee = (fee: SizeFee): fee is Extract<SizeFee, { state: "configured" }> =>
    fee.policyId === dogPolicy?.id && fee.state === "configured";
  const [service, setService] = useState(initial);
  const [priceDraft, setPriceDraft] = useState(() =>
    draftFromPrice(initial.advertisedPrice, initial.advertisedBasis, initial.chargeBasis));
  const [durationDrafts, setDurationDrafts] = useState<Record<string, PriceDraft>>(() =>
    Object.fromEntries(initial.durationPrices.map((item) => [durationKey(item.duration),
      draftFromPrice(item.advertisedPrice, item.advertisedBasis, item.chargeBasis)])));
  const [durationValue, setDurationValue] = useState("");
  const [durationUnit, setDurationUnit] = useState<Duration["unit"]>("hour");
  const [feeState, setFeeState] = useState<Record<string, SizeFee["state"]>>(() =>
    Object.fromEntries(initial.sizeSurcharges.filter((fee) => fee.policyId === dogPolicy?.id)
      .map((fee) => [fee.bandLabel, fee.state])));
  const [feeAmounts, setFeeAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial.sizeSurcharges.filter(configuredDogFee)
      .map((fee) => [fee.bandLabel, (fee.amountCentavos / 100).toFixed(2)])));
  const [feeBasis, setFeeBasis] = useState<Record<string, Basis[] | null>>(() =>
    Object.fromEntries(initial.sizeSurcharges.filter(configuredDogFee)
      .map((fee) => [fee.bandLabel, fee.billingBasis])));
  const [additionalPetState, setAdditionalPetState] = useState<"unconfigured" | "not_applicable" | "configured">(
    initial.additionalPetFee?.state ?? "unconfigured");
  const [additionalPetAmount, setAdditionalPetAmount] = useState(
    initial.additionalPetFee?.state === "configured"
      ? (initial.additionalPetFee.amountCentavos / 100).toFixed(2) : "");
  const [additionalPetBasis, setAdditionalPetBasis] = useState<Basis[] | null>(
    initial.additionalPetFee?.state === "configured" ? initial.additionalPetFee.billingBasis : null);
  const [additionalPetTypes, setAdditionalPetTypes] = useState<("Dog" | "Cat" | "Other")[]>(
    initial.additionalPetFee?.state === "configured" ? initial.additionalPetFee.petTypes : []);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    void Promise.all(service.imagePaths.map(async (path) => {
      try { return [path, await signedProviderProfileImageUrl(path)] as const; }
      catch { return [path, ""] as const; }
    })).then((pairs) => { if (live) setImageUrls(Object.fromEntries(pairs)); });
    return () => { live = false; };
  }, [service.imagePaths]);

  const set = (patch: Partial<CatalogService>) => setService((current) => ({ ...current, ...patch }));

  async function addImage() {
    if (busy || service.imagePaths.length >= 5) return;
    setError(""); setBusy(true);
    try {
      const uri = await pickProfileImage("petsy-service-images", false);
      if (!uri) return;
      const path = await uploadProviderProfileImage("sitter", accountId, uri);
      set({ imagePaths: [...service.imagePaths, path] });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Image upload failed."); }
    finally { setBusy(false); }
  }

  function addDuration() {
    const value = Number(durationValue);
    if (!Number.isFinite(value) || value <= 0 || !durationValue.trim()) {
      setError("Enter a positive duration."); return;
    }
    const duration = { value, unit: durationUnit };
    if (service.durationOptions.some((item) => durationKey(item) === durationKey(duration))) {
      setError("That duration is already listed."); return;
    }
    set({ durationOptions: [...service.durationOptions, duration] });
    setDurationValue(""); setError("");
  }

  async function save() {
    setError("");
    const price = priceFromDraft(priceDraft);
    if (price === "invalid") { setError("Enter valid advertised PHP amounts; a range needs a maximum at least as high as its minimum."); return; }
    if (service.active && (!service.description.trim() || !service.petTypes?.length ||
        !price || (price.method !== "quotation" && !priceDraft.chargeBasis))) {
      setError("An active service needs a description, pet types, advertised pricing, and a confirmed charge basis when priced.");
      return;
    }
    const durationPrices: CatalogService["durationPrices"] = [];
    for (const duration of service.durationOptions) {
      const draft = durationDrafts[durationKey(duration)];
      if (!draft || draft.method === "unconfigured") continue;
      const amount = priceFromDraft(draft);
      if (!amount || amount === "invalid") { setError("Review the duration-specific price amounts."); return; }
      if (service.active && amount.method !== "quotation" && !draft.chargeBasis) {
        setError("Active duration prices need a confirmed charge basis."); return;
      }
      durationPrices.push({ duration, advertisedPrice: amount,
        advertisedBasis: amount.method === "quotation" ? null : draft.advertisedBasis,
        chargeBasis: draft.chargeBasis });
    }
    const sizeSurcharges: SizeFee[] = service.sizeSurcharges.filter((fee) => fee.policyId !== dogPolicy?.id);
    if (dogPolicy) for (const band of dogPolicy.bands) {
      const state = feeState[band.label];
      if (!state) continue;
      if (state !== "configured") {
        sizeSurcharges.push({ policyId: dogPolicy.id, bandLabel: band.label, state });
        continue;
      }
      const amount = parsePesos(feeAmounts[band.label] ?? "");
      const basis = feeBasis[band.label];
      if (amount === null || !basis) {
        setError(`Enter a valid surcharge amount and basis for ${band.label}.`); return;
      }
      sizeSurcharges.push({ policyId: dogPolicy.id, bandLabel: band.label, state,
        method: "fixed_amount", amountCentavos: amount, billingBasis: basis });
    }
    let additionalPetFee: NonNullable<CatalogService["additionalPetFee"]>;
    if (additionalPetState === "configured") {
      const amount = parsePesos(additionalPetAmount);
      if (amount === null || !additionalPetBasis || !additionalPetTypes.length ||
          additionalPetTypes.some((type) => !service.petTypes?.includes(type))) {
        setError("Enter a valid additional-pet amount, basis, and supported pet type."); return;
      }
      additionalPetFee = { state: "configured", method: "fixed_amount",
        amountCentavos: amount, billingBasis: additionalPetBasis, petTypes: additionalPetTypes };
    } else additionalPetFee = { state: additionalPetState };
    setBusy(true);
    try {
      await onSave({ ...service, advertisedPrice: price,
        advertisedBasis: price?.method === "quotation" ? null : priceDraft.advertisedBasis,
        chargeBasis: priceDraft.chargeBasis, durationPrices, sizeSurcharges, additionalPetFee });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Service could not be saved."); }
    finally { setBusy(false); }
  }

  return <View style={styles.card}>
    <Text style={styles.heading}>{initial.name || "New service"}</Text>
    <TextField label="Service name" value={service.name} onChange={(name) => set({ name })} />
    <TextField label="Description" value={service.description}
      onChange={(description) => set({ description })} multiline />
    <TextField label="Coverage restriction (optional)" value={service.coverageRestriction ?? ""}
      onChange={(value) => set({ coverageRestriction: value.trim() || null })} />
    <Text style={styles.label}>Service images (up to 5)</Text>
    <View style={styles.images}>{service.imagePaths.map((path) => <View key={path} style={styles.imageItem}>
      <ProfileImage uri={imageUrls[path]} name={service.name || "Service"} kind="sitter" size={72} />
      <Pressable accessibilityRole="button" onPress={() =>
        set({ imagePaths: service.imagePaths.filter((item) => item !== path) })}>
        <Text style={styles.link}>Remove</Text>
      </Pressable>
    </View>)}</View>
    <Pressable accessibilityRole="button" disabled={busy || service.imagePaths.length >= 5}
      onPress={() => { void addImage(); }}><Text style={styles.link}>Add service image</Text></Pressable>
    <Text style={styles.label}>Applicable pet types</Text>
    <View style={styles.row}>{(["Dog", "Cat", "Other"] as const).map((type) => {
      const selected = service.petTypes?.includes(type) ?? false;
      return <Pressable key={type} accessibilityRole="button"
        accessibilityState={{ selected }} onPress={() => set({ petTypes: selected
          ? (service.petTypes ?? []).filter((item) => item !== type)
          : [...(service.petTypes ?? []), type] })}
        style={[styles.chip, selected && styles.chipActive]}><Text style={styles.chipText}>{type}</Text></Pressable>;
    })}</View>
    <PricingFields draft={priceDraft} onChange={setPriceDraft} />
    <Text style={styles.label}>Duration options (independent of billing units)</Text>
    <View style={styles.row}><View style={styles.durationInput}>
      <TextField label="Duration" value={durationValue} onChange={setDurationValue} keyboardType="decimal-pad" />
    </View><ChoiceRow label="Unit" value={durationUnit} onChange={setDurationUnit}
      options={durationUnits.map((unit) => ({ label: unit, value: unit }))} /></View>
    <Pressable accessibilityRole="button" onPress={addDuration}><Text style={styles.link}>Add duration</Text></Pressable>
    {service.durationOptions.map((duration) => {
      const key = durationKey(duration);
      return <View key={key} style={styles.subcard}>
        <View style={styles.between}><Text style={styles.label}>{duration.value} {duration.unit}</Text>
          <Pressable accessibilityRole="button" onPress={() => set({ durationOptions:
            service.durationOptions.filter((item) => durationKey(item) !== key) })}>
            <Text style={styles.link}>Remove</Text></Pressable></View>
        <PricingFields label="Duration-specific advertised price (optional)"
          draft={durationDrafts[key] ?? draftFromPrice(null, null, null)}
          onChange={(draft) => setDurationDrafts((current) => ({ ...current, [key]: draft }))} />
      </View>;
    })}
    {dogPolicy ? <View style={styles.subcard}>
      <Text style={styles.heading}>Dog size fees</Text>
      <Text style={styles.help}>Approved boundaries are fixed. Fees apply only to this service.</Text>
      {dogPolicy.bands.map((band) => <View key={band.label} style={styles.feeRow}>
        <Text style={styles.label}>{band.label}: &gt;{band.minKg} kg{band.maxKg === null ? "" : ` to ${band.maxKg} kg`}</Text>
        <ChoiceRow label="Surcharge state" options={feeStates}
          value={feeState[band.label] ?? "unconfigured"}
          onChange={(state) => setFeeState((current) => ({ ...current, [band.label]: state }))} />
        {feeState[band.label] === "configured" ? <>
          <TextField label={`${band.label} additional fee (PHP)`} value={feeAmounts[band.label] ?? ""}
            onChange={(value) => setFeeAmounts((current) => ({ ...current, [band.label]: value }))}
            keyboardType="decimal-pad" />
          <BasisChoices label={`${band.label} surcharge basis`} value={feeBasis[band.label] ?? null}
            onChange={(value) => setFeeBasis((current) => ({ ...current, [band.label]: value }))} />
        </> : null}
      </View>)}
    </View> : <Text style={styles.help}>No provider dog size policy is configured. No size fee is assumed.</Text>}
    <View style={styles.subcard}>
      <Text style={styles.heading}>Additional-pet pricing</Text>
      <Text style={styles.help}>The base rate is separate. A configured extra fee is saved but is not included in automatic multi-pet estimates until its calculation rule is approved.</Text>
      <ChoiceRow label="Additional-pet policy" value={additionalPetState}
        onChange={setAdditionalPetState} options={[
          { label: "Unconfigured", value: "unconfigured" },
          { label: "Not applicable", value: "not_applicable" },
          { label: "Configured", value: "configured" }]} />
      {additionalPetState === "configured" ? <>
        <TextField label="Additional-pet fee (PHP)" value={additionalPetAmount}
          onChange={setAdditionalPetAmount} keyboardType="decimal-pad" />
        <BasisChoices label="Additional-pet billing unit" value={additionalPetBasis}
          onChange={setAdditionalPetBasis} />
        <Text style={styles.label}>Applicable pet types</Text>
        <View style={styles.row}>{(["Dog", "Cat", "Other"] as const)
          .filter((type) => service.petTypes?.includes(type)).map((type) => {
            const selected = additionalPetTypes.includes(type);
            return <Pressable key={type} accessibilityRole="button" accessibilityState={{ selected }}
              onPress={() => setAdditionalPetTypes((current) => selected
                ? current.filter((item) => item !== type) : [...current, type])}
              style={[styles.chip, selected && styles.chipActive]}>
              <Text style={styles.chipText}>{type}</Text>
            </Pressable>;
          })}</View>
      </> : null}
    </View>
    <ChoiceRow label="Catalog service status" value={service.active ? "active" : "inactive"}
      onChange={(value) => set({ active: value === "active" })}
      options={[{ label: "Inactive", value: "inactive" }, { label: "Active", value: "active" }]} />
    <Text style={styles.help}>An active service appears on an eligible public provider profile after saving. Booking eligibility is separate. Existing bookings keep their recorded prices.</Text>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <PrimaryButton label="Review service changes" onPress={() => { void save(); }} busy={busy} />
    <Pressable accessibilityRole="button" onPress={onCancel}><Text style={styles.link}>Cancel</Text></Pressable>
  </View>;
}

const durationKey = (duration: Duration) => `${duration.value}:${duration.unit}`;

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  subcard: { backgroundColor: colors.surfaceMuted, borderRadius: radius.input,
    padding: spacing.md, gap: spacing.md },
  heading: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 19 },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13 },
  error: { color: colors.error, fontFamily: fontFamily.semibold, fontSize: 14 },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14, paddingVertical: spacing.xs },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "flex-end" },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  images: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  imageItem: { alignItems: "center" }, durationInput: { minWidth: 90 },
  chip: { borderColor: colors.borderStrong, borderWidth: 1, borderRadius: radius.pill,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { color: colors.text, fontFamily: fontFamily.semibold },
  feeRow: { borderTopColor: colors.border, borderTopWidth: 1, paddingTop: spacing.md, gap: spacing.sm },
});
