import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useRole } from "@/features/roles/RoleStore";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { formatPeso, PET_SIZE_LABELS, type AdditionalPricingOptions } from "@/features/sitters/model";
import { apiRequest } from "@/lib/api";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { AddOnEditor } from "./AddOnEditor";
import { ServiceEditor } from "./ServiceEditor";
import { DOG_BANDS, advertisedPriceText, pesosText, type CatalogAddOn, type CatalogService,
  type ProviderCatalog } from "./catalogTypes";

type Editing = { kind: "service"; item: CatalogService } | { kind: "addOn"; item: CatalogAddOn } | null;
type Pending = { next: ProviderCatalog; editing: Editing; expectedVersion: number };
const offeredAddOnNames = new Set(["Medication care", "Premium add-ons", "Meet & Greet"]);
const SERVICE_CATALOG_MANAGEMENT_VISIBLE = false;

export function ServicesScreen() {
  return SERVICE_CATALOG_MANAGEMENT_VISIBLE ? <ServicesManagementScreen /> : <CurrentProfileServicesScreen />;
}

function ProfilePriceSummary({ price, label = "Starting price" }: { price?: number; label?: string }) {
  return typeof price === "number" ? <>
    <Text style={styles.price}>{label}: {formatPeso(price)}</Text>
  </> : <Text style={styles.caution}>Price incomplete</Text>;
}

function cloneProfilePricing(pricing: AdditionalPricingOptions): AdditionalPricingOptions {
  return {
    ...pricing,
    sizeRates: { ...pricing.sizeRates },
    ...(pricing.additionalDogRates ? { additionalDogRates: { ...pricing.additionalDogRates } } : {}),
    overtimeRates: pricing.overtimeRates.map((rate) => ({ ...rate })),
  };
}

function CurrentProfileServicesScreen() {
  const { providerClassification } = useRole();
  const { sitter: profile, saveSitter } = useProfiles();
  const [editing, setEditing] = useState<
    | { kind: "service"; index: number; description: string; price: string; pricing?: AdditionalPricingOptions }
    | { kind: "addOn"; name: string; price: string; description: string }
    | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [showBreedSizeRates, setShowBreedSizeRates] = useState(false);
  const [showAdditionalPetRates, setShowAdditionalPetRates] = useState(false);
  const [showOvertimeRates, setShowOvertimeRates] = useState(false);
  const profileServices: { name: string; description: string; price?: number; unit?: string; additionalPricing?: AdditionalPricingOptions }[] =
    providerClassification === "independent" ? profile?.listing?.services ?? []
      : providerClassification === "organization" ? profile?.listing?.services ??
        (profile && "services" in profile && Array.isArray(profile.services)
          ? profile.services as { name: string; description: string }[] : []) : [];
  const profileAddOns = profile?.listing?.addOns ?? [];

  function editService(index: number, service: (typeof profileServices)[number]) {
    setSaveError("");
    setShowBreedSizeRates(false);
    setShowAdditionalPetRates(false);
    setShowOvertimeRates(false);
    setEditing({ kind: "service", index, description: service.description,
      price: service.price == null ? "" : String(service.price),
      ...(service.additionalPricing ? { pricing: cloneProfilePricing(service.additionalPricing) } : {}) });
  }

  function editAddOn(addOn: (typeof profileAddOns)[number]) {
    setSaveError("");
    setEditing({ kind: "addOn", name: addOn.name, price: String(addOn.price), description: addOn.description ?? "" });
  }

  function validatePrice(price: string) {
    const amount = Number(price);
    return Number.isInteger(amount) && amount >= 1 && amount <= 100000 ? amount : null;
  }

  async function saveService(index: number) {
    if (!profile?.listing || editing?.kind !== "service" || editing.index !== index || saving) return;
    const amount = validatePrice(editing.price);
    if (amount === null) { setSaveError("Enter a whole-peso price from ₱1 to ₱100,000."); return; }
    if (editing.description.trim().length > 120) { setSaveError("Keep the description under 120 characters."); return; }
    const sizeRatesValid = !editing.pricing || PET_SIZE_LABELS.every((label) => Number.isInteger(editing.pricing?.sizeRates[label]) &&
      editing.pricing!.sizeRates[label] >= 1 && editing.pricing!.sizeRates[label] <= 100000);
    const additionalDogRates = editing.pricing?.additionalDogRates;
    const additionalDogRatesValid = !additionalDogRates || PET_SIZE_LABELS.every((label) => Number.isInteger(additionalDogRates[label]) &&
      additionalDogRates[label] >= 1 && additionalDogRates[label] <= 100000);
    const additionalCatRate = editing.pricing?.additionalCatRate;
    const additionalCatRateValid = additionalCatRate === undefined || (Number.isInteger(additionalCatRate) &&
      additionalCatRate >= 1 && additionalCatRate <= 100000);
    const overtimeValid = !editing.pricing || editing.pricing.overtimeRates.every((rate) => Number.isInteger(rate.amount) &&
      rate.amount >= 1 && rate.amount <= 100000);
    if (!sizeRatesValid || !additionalDogRatesValid || !additionalCatRateValid || !overtimeValid) {
      setSaveError("Enter whole-peso pricing rates from ₱1 to ₱100,000."); return;
    }
    const listing = profile.listing;
    setSaving(true); setSaveError("");
    try {
      await saveSitter({ ...profile, listing: { ...listing, services: listing.services.map((service, serviceIndex) =>
        serviceIndex === index ? { ...service, description: editing.description.trim(), price: amount,
          ...(editing.pricing ? { additionalPricing: { ...editing.pricing,
            sizeRates: { ...editing.pricing.sizeRates, Small: amount } } } : {}) } : service) } });
      setEditing(null);
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Service could not be saved.");
    } finally { setSaving(false); }
  }

  async function saveAddOn(name: string) {
    if (!profile?.listing || editing?.kind !== "addOn" || editing.name !== name || saving) return;
    const amount = validatePrice(editing.price);
    if (amount === null) { setSaveError("Enter a whole-peso price from ₱1 to ₱100,000."); return; }
    if (editing.description.trim().length > 120) { setSaveError("Keep the description under 120 characters."); return; }
    const description = editing.description.trim();
    const listing = profile.listing;
    setSaving(true); setSaveError("");
    try {
      await saveSitter({ ...profile, listing: { ...listing, addOns: (listing.addOns ?? []).map((addOn) =>
        addOn.name === name ? { ...addOn, price: amount, description: description || undefined } : addOn) } });
      setEditing(null);
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Add-on could not be saved.");
    } finally { setSaving(false); }
  }

  return <Screen bottomNavigation><View style={styles.content}>
    <Text style={styles.eyebrow}>PET SITTER WORKSPACE</Text>
    <Text style={styles.title}>Services & pricing</Text>
    <Text style={styles.help}>Your current profile services and add-ons.</Text>
    {profileServices.length ? <>
      <View style={styles.catalogHeading}>
        <Text style={styles.heading}>Current profile services</Text>
        <Text style={styles.priceDetail}>{profileServices.length} {profileServices.length === 1 ? "service" : "services"}</Text>
      </View>
      {profileServices.map((service, index) => {
        const isEditing = editing?.kind === "service" && editing.index === index;
        return <View key={`${service.name}:${index}`} style={styles.card}>
          <View style={styles.between}>
            <Text style={styles.cardTitle}>{service.name}</Text>
            {!isEditing ? <Pressable accessibilityRole="button" disabled={editing !== null || saving || !profile?.listing?.services[index]}
              onPress={() => editService(index, service)}><Text style={[styles.link, (editing !== null || saving) && styles.disabledLink]}>Edit</Text></Pressable> : null}
          </View>
          {isEditing && editing.kind === "service" ? <>
            <Text style={styles.label}>Description</Text>
            <TextInput
              accessibilityLabel={`${service.name} description`}
              value={editing.description}
              onChangeText={(description) => setEditing((current) => current?.kind === "service" && current.index === index
                ? { ...current, description } : current)}
              maxLength={120}
              multiline
              placeholder="Service description"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, styles.multiline]}
            />
            <Text style={styles.label}>Starting price (₱)</Text>
            <TextInput
              accessibilityLabel={`${service.name} price`}
              value={editing.price}
              onChangeText={(price) => setEditing((current) => current?.kind === "service" && current.index === index
                ? { ...current, price: price.replace(/\D/g, "").slice(0, 6),
                  ...(current.pricing ? { pricing: { ...current.pricing,
                    sizeRates: { ...current.pricing.sizeRates, Small: Number(price.replace(/\D/g, "").slice(0, 6)) } } } : {}) } : current)}
              keyboardType="number-pad"
              placeholder="Enter price"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            {editing.pricing ? <>
              <View style={styles.pricingGroup}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: showBreedSizeRates }}
                  onPress={() => setShowBreedSizeRates((current) => !current)} style={styles.pricingCategoryToggle}>
                  <Text style={styles.label}>Breed size rates</Text>
                  <Ionicons name={showBreedSizeRates ? "chevron-up" : "chevron-down"} size={17} color={colors.primary} />
                </Pressable>
                {showBreedSizeRates ? <>
                <Text style={styles.priceDetail}>Small matches the starting price: ₱{editing.price || "0"}.</Text>
                {PET_SIZE_LABELS.filter((label) => label !== "Small").map((label) =>
                  <View key={label} style={styles.rateField}>
                    <Text style={styles.label}>{label} (₱)</Text>
                    <TextInput
                      accessibilityLabel={`${service.name} ${label} size rate`}
                      value={String(editing.pricing!.sizeRates[label])}
                      onChangeText={(text) => setEditing((current) => current?.kind === "service" && current.index === index && current.pricing
                        ? { ...current, pricing: { ...current.pricing, sizeRates: { ...current.pricing.sizeRates,
                          [label]: Number(text.replace(/\D/g, "").slice(0, 6)) } } } : current)}
                      keyboardType="number-pad"
                      placeholder="Enter rate"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>)}
                </> : null}
              </View>
              <View style={styles.pricingGroup}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAdditionalPetRates }}
                  onPress={() => setShowAdditionalPetRates((current) => !current)} style={styles.pricingCategoryToggle}>
                  <Text style={styles.label}>Additional pet rates</Text>
                  <Ionicons name={showAdditionalPetRates ? "chevron-up" : "chevron-down"} size={17} color={colors.primary} />
                </Pressable>
                {showAdditionalPetRates ? <>
                {editing.pricing.additionalDogRates ? <>
                  <Text style={styles.priceDetail}>Additional dog price by size (₱)</Text>
                  {PET_SIZE_LABELS.map((label) =>
                    <View key={`additional-dog-${label}`} style={styles.rateField}>
                      <Text style={styles.label}>{label} (₱)</Text>
                      <TextInput
                        accessibilityLabel={`${service.name} additional dog ${label} rate`}
                        value={String(editing.pricing!.additionalDogRates?.[label] ?? "")}
                        onChangeText={(text) => setEditing((current) => current?.kind === "service" && current.index === index && current.pricing?.additionalDogRates
                          ? { ...current, pricing: { ...current.pricing, additionalDogRates: { ...current.pricing.additionalDogRates,
                            [label]: Number(text.replace(/\D/g, "").slice(0, 6)) } } } : current)}
                        keyboardType="number-pad"
                        placeholder="Enter rate"
                        placeholderTextColor={colors.textMuted}
                        style={styles.input}
                      />
                    </View>)}
                </> : null}
                {service.name === "Drop-in visits" || service.name === "Overnight-Pet Sitting" ? <View style={styles.rateField}>
                  <Text style={styles.label}>Additional cat price (₱)</Text>
                  <TextInput
                    accessibilityLabel={`${service.name} additional cat price`}
                    value={String(editing.pricing.additionalCatRate ?? "")}
                    onChangeText={(text) => setEditing((current) => current?.kind === "service" && current.index === index && current.pricing
                      ? { ...current, pricing: { ...current.pricing,
                        additionalCatRate: Number(text.replace(/\D/g, "").slice(0, 6)) } } : current)}
                    keyboardType="number-pad"
                    placeholder="Enter rate"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View> : null}
                {!editing.pricing.additionalDogRates && service.name !== "Drop-in visits" && service.name !== "Overnight-Pet Sitting"
                  ? <Text style={styles.priceDetail}>No additional pet rates configured for this service.</Text> : null}
                </> : null}
              </View>
              <View style={styles.pricingGroup}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: showOvertimeRates }}
                  onPress={() => setShowOvertimeRates((current) => !current)} style={styles.pricingCategoryToggle}>
                  <Text style={styles.label}>Overtime charges</Text>
                  <Ionicons name={showOvertimeRates ? "chevron-up" : "chevron-down"} size={17} color={colors.primary} />
                </Pressable>
                {showOvertimeRates ? <>
                {editing.pricing.overtimeRates.length ? editing.pricing.overtimeRates.map((rate, rateIndex) =>
                  <View key={`${rate.label}:${rateIndex}`} style={styles.rateField}>
                    <Text style={styles.label}>{rate.label} (₱ per {rate.unit})</Text>
                    <TextInput
                      accessibilityLabel={`${service.name} ${rate.label} overtime charge`}
                      value={String(rate.amount)}
                      onChangeText={(text) => setEditing((current) => current?.kind === "service" && current.index === index && current.pricing
                        ? { ...current, pricing: { ...current.pricing, overtimeRates: current.pricing.overtimeRates.map((item, itemIndex) =>
                          itemIndex === rateIndex ? { ...item, amount: Number(text.replace(/\D/g, "").slice(0, 6)) } : item) } } : current)}
                      keyboardType="number-pad"
                      placeholder="Enter charge"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>) : <Text style={styles.priceDetail}>No overtime charges configured.</Text>}
                </> : null}
              </View>
            </> : <Text style={styles.priceDetail}>No breed-size rates or overtime charges are configured for this service.</Text>}
            {saveError ? <Text accessibilityRole="alert" style={styles.error}>{saveError}</Text> : null}
            <PrimaryButton label="Save service" onPress={() => { void saveService(index); }} busy={saving} />
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => { setEditing(null); setSaveError(""); }}>
              <Text style={styles.link}>Cancel</Text>
            </Pressable>
          </> : <>
            <ProfilePriceSummary price={service.price} />
          </>}
        </View>;
      })}
    </> : null}
    {!profileServices.length ? <Text style={styles.priceDetail}>No current profile services.</Text> : null}
    {profileAddOns.length ? <>
      <View style={styles.catalogHeading}>
        <Text style={styles.heading}>Current profile add-ons</Text>
        <Text style={styles.priceDetail}>{profileAddOns.length} {profileAddOns.length === 1 ? "add-on" : "add-ons"}</Text>
      </View>
      {profileAddOns.map((addOn) => {
        const isEditing = editing?.kind === "addOn" && editing.name === addOn.name;
        return <View key={addOn.name} style={styles.card}>
          <View style={styles.between}>
            <Text style={styles.cardTitle}>{addOn.name}</Text>
            {!isEditing ? <Pressable accessibilityRole="button" disabled={editing !== null || saving || !profile?.listing}
              onPress={() => editAddOn(addOn)}><Text style={[styles.link, (editing !== null || saving) && styles.disabledLink]}>Edit</Text></Pressable> : null}
          </View>
          {isEditing && editing.kind === "addOn" ? <>
            <Text style={styles.label}>Description (optional)</Text>
            <TextInput
              accessibilityLabel={`${addOn.name} description`}
              value={editing.description}
              onChangeText={(description) => setEditing((current) => current?.kind === "addOn" && current.name === addOn.name
                ? { ...current, description } : current)}
              maxLength={120}
              multiline
              placeholder="Add details about this add-on"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, styles.multiline]}
            />
            <Text style={styles.label}>Price (₱)</Text>
            <TextInput
              accessibilityLabel={`${addOn.name} price`}
              value={editing.price}
              onChangeText={(price) => setEditing((current) => current?.kind === "addOn" && current.name === addOn.name
                ? { ...current, price: price.replace(/\D/g, "").slice(0, 6) } : current)}
              keyboardType="number-pad"
              placeholder="Enter price"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            {saveError ? <Text accessibilityRole="alert" style={styles.error}>{saveError}</Text> : null}
            <PrimaryButton label="Save add-on" onPress={() => { void saveAddOn(addOn.name); }} busy={saving} />
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => { setEditing(null); setSaveError(""); }}>
              <Text style={styles.link}>Cancel</Text>
            </Pressable>
          </> : <>
            {addOn.description ? <Text style={styles.priceDetail}>{addOn.description}</Text> : null}
            <ProfilePriceSummary price={addOn.price} label="Fixed price" />
          </>}
        </View>;
      })}
    </> : <Text style={styles.priceDetail}>No current profile add-ons.</Text>}
  </View></Screen>;
}

function ServicesManagementScreen() {
  const { accountId, providerClassification } = useRole();
  const { sitter: profile } = useProfiles();
  const existingServices: { name: string; description: string; price?: number; unit?: string }[] =
    providerClassification === "independent" ? profile?.listing?.services ?? []
      : providerClassification === "organization" ? profile?.listing?.services ??
        (profile && "services" in profile && Array.isArray(profile.services)
          ? profile.services as { name: string; description: string }[] : []) : [];
  const [catalog, setCatalog] = useState<ProviderCatalog | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const offeredAddOns = catalog?.addOns.filter((addOn) => offeredAddOnNames.has(addOn.name)) ?? [];
  const additionalPricingAddOns = catalog?.addOns.filter((addOn) => !offeredAddOnNames.has(addOn.name)) ?? [];

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true); setError(""); setPending(null); setEditing(null);
    try {
      const response = await apiRequest<{ catalog: ProviderCatalog | null }>("/v1/me/sitter/catalog");
      setCatalog(response.catalog ?? { providerId: accountId, version: 0, currency: "PHP",
        source: "authorized", sizePolicies: [], services: [], addOns: [] });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Services could not be loaded."); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function newId() {
    const result = await apiRequest<{ id: string }>("/v1/me/sitter/catalog/id", { method: "POST" });
    return result.id;
  }

  async function save(next: ProviderCatalog) {
    if (!catalog) return;
    setPending({ next, editing, expectedVersion: catalog.version });
    setEditing(null);
    setError(""); setNotice("");
  }

  async function confirmSave() {
    if (!catalog || !pending || busy) return;
    setBusy(true); setError("");
    try {
      const result = await apiRequest<{ catalog: ProviderCatalog }>("/v1/me/sitter/catalog", {
        method: "PUT", body: JSON.stringify({ expectedVersion: pending.expectedVersion,
          catalog: { services: pending.next.services, sizePolicies: pending.next.sizePolicies,
            addOns: pending.next.addOns } }),
      });
      setCatalog(result.catalog);
      setPending(null);
      setNotice("Pricing saved and effective for eligible listings and new estimates. Existing bookings keep their recorded prices.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Pricing could not be saved."); }
    finally { setBusy(false); }
  }

  function revisePending() {
    if (!pending) return;
    const previous = pending.editing;
    setEditing(previous?.kind === "service"
      ? { kind: "service", item: pending.next.services.find((item) => item.id === previous.item.id)! }
      : previous?.kind === "addOn"
        ? { kind: "addOn", item: pending.next.addOns.find((item) => item.id === previous.item.id)! }
        : null);
    setPending(null); setError("");
  }

  async function beginService() {
    setError(""); setBusy(true);
    try {
      const id = await newId();
      setEditing({ kind: "service", item: { id, name: "", description: "", imagePaths: [],
        petTypes: null, durationOptions: [], durationPrices: [], active: false,
        advertisedPrice: null, advertisedBasis: null, chargeBasis: null,
        coverageRestriction: null, sizeSurcharges: [], additionalPetFee: { state: "unconfigured" },
        requireNondecreasingSizeFees: false } });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start a service."); }
    finally { setBusy(false); }
  }

  async function beginAddOn() {
    setError(""); setBusy(true);
    try {
      const id = await newId();
      setEditing({ kind: "addOn", item: { id, name: "", description: "", kind: "standard",
        advertisedPrice: null, advertisedBasis: null, chargeBasis: null,
        serviceIds: [], quantityLimit: null, coverageRestriction: null, active: false } });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start an add-on."); }
    finally { setBusy(false); }
  }

  async function enableDogPolicy() {
    if (!catalog) return;
    setError(""); setBusy(true);
    try {
      const id = await newId();
      await save({ ...catalog, sizePolicies: [...catalog.sizePolicies,
        { id, petType: "Dog", active: true, bands: DOG_BANDS.map((band) => ({ ...band })) }] });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Dog size rules could not be saved."); }
    finally { setBusy(false); }
  }

  if (loading) return <Screen bottomNavigation><ActivityIndicator color={colors.primary} />
    <Text style={styles.help}>Loading your services…</Text></Screen>;

  return <Screen bottomNavigation>
    <View style={styles.content}>
      <Text style={styles.eyebrow}>PET SITTER WORKSPACE</Text>
      <Text style={styles.title}>Services & pricing</Text>
      <Text style={styles.help}>Manage the services Pet Owners can request and the prices used for new estimates. Existing bookings keep their recorded prices.</Text>
      {error ? <View style={styles.errorCard}><Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={() => { void load(); }}><Text style={styles.link}>Retry</Text></Pressable>
      </View> : null}
      {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
      {catalog ? <>
        <View style={styles.catalogMeta}>
          <Text style={styles.version}>Catalog version {catalog.version || "not saved"}</Text>
          <Text style={styles.directPricing}>Direct provider pricing</Text>
        </View>
        {pending ? <View style={styles.card}>
          <Text style={styles.heading}>Review pricing changes</Text>
          <Text style={styles.help}>Confirm this version to save it directly. Public visibility still requires provider and service eligibility.</Text>
          {pending.editing?.kind === "service" ? (() => {
            const item = pending.next.services.find((service) => service.id === pending.editing?.item.id)!;
            return <>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.help}>{item.description}</Text>
              <Text style={styles.help}>Previous base: {advertisedPriceText(
                catalog.services.find((service) => service.id === item.id)?.advertisedPrice ?? null)}</Text>
              <Text style={styles.help}>New base: {advertisedPriceText(item.advertisedPrice)}
                {item.chargeBasis ? ` / ${item.chargeBasis.join(" + ")}` : " · charge basis unresolved"}</Text>
              <Text style={styles.help}>Pet types: {item.petTypes?.join(", ") || "unconfigured"} · {item.durationOptions.length} duration option(s) · {item.imagePaths.length} image(s)</Text>
              {item.durationPrices.map((price) => <Text key={`${price.duration.value}:${price.duration.unit}`} style={styles.help}>
                {price.duration.value} {price.duration.unit}: {advertisedPriceText(price.advertisedPrice)}
              </Text>)}
              {item.sizeSurcharges.filter((fee) => fee.state === "configured").map((fee) => <Text
                key={`${fee.policyId}:${fee.bandLabel}`} style={styles.help}>
                {fee.bandLabel} size fee: ₱{pesosText(fee.amountCentavos)} / {fee.billingBasis.join(" + ")}
              </Text>)}
              <Text style={styles.help}>Additional-pet fee: {item.additionalPetFee?.state === "configured"
                ? `₱${pesosText(item.additionalPetFee.amountCentavos)} / ${item.additionalPetFee.billingBasis.join(" + ")} for ${item.additionalPetFee.petTypes.join(", ")} (stored; not auto-charged)`
                : item.additionalPetFee?.state === "not_applicable" ? "Not applicable" : "Unconfigured"}</Text>
              <Text style={styles.help}>Coverage: {item.coverageRestriction || "No restriction set"} · {item.active ? "Active" : "Inactive"}</Text>
            </>;
          })() : pending.editing?.kind === "addOn" ? (() => {
            const item = pending.next.addOns.find((addOn) => addOn.id === pending.editing?.item.id)!;
            return <>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.help}>{item.description}</Text>
              <Text style={styles.help}>Previous: {advertisedPriceText(
                catalog.addOns.find((addOn) => addOn.id === item.id)?.advertisedPrice ?? null)}</Text>
              <Text style={styles.help}>New: {advertisedPriceText(item.advertisedPrice)}
                {item.chargeBasis ? ` / ${item.chargeBasis.join(" + ")}` : " · charge basis unresolved"}</Text>
              <Text style={styles.help}>{item.serviceIds.length} applicable service(s) · {item.kind} · {item.active ? "Active" : "Inactive"}</Text>
              <Text style={styles.help}>Coverage: {item.coverageRestriction || "No restriction set"}</Text>
            </>;
          })() : <Text style={styles.help}>Apply the approved provider dog weight bands. Service-specific fees remain separate.</Text>}
          <PrimaryButton label="Confirm and save pricing" onPress={() => { void confirmSave(); }} busy={busy} />
          <Pressable accessibilityRole="button" disabled={busy} onPress={revisePending}>
            <Text style={styles.link}>Back to edit</Text></Pressable>
        </View> : null}
        {existingServices.length ? <View style={styles.legacyCard}>
          <View style={styles.legacyHeading}>
            <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
            <Text style={styles.legacyTitle}>Current profile services</Text>
          </View>
          <Text style={styles.help}>These are from your existing profile. Existing booking requests continue to use this setup.</Text>
          {existingServices.map((service, index) => <View key={`${service.name}:${index}`} style={styles.legacyService}>
            <View style={styles.between}>
              <Text style={styles.cardTitle}>{service.name}</Text>
              {typeof service.price === "number" ? <Text style={styles.legacyPrice}>
                {formatPeso(service.price)} / {service.unit}</Text> : null}
            </View>
            <Text style={styles.help}>{service.description}</Text>
          </View>)}
          {providerClassification === "independent" ? <Pressable accessibilityRole="button"
            onPress={() => router.push("/setup-profile")} style={styles.secondaryLink}>
            <Text style={styles.link}>Edit current booking services</Text>
          </Pressable> : null}
        </View> : null}
        {!pending && editing?.kind === "service" ? <ServiceEditor key={editing.item.id}
          initial={editing.item}
          dogPolicy={catalog.sizePolicies.find((policy) => policy.petType === "Dog" && policy.active) ?? null}
          onCancel={() => setEditing(null)}
          onSave={(item) => save({ ...catalog, services: catalog.services.some((existing) => existing.id === item.id)
            ? catalog.services.map((existing) => existing.id === item.id ? item : existing)
            : [...catalog.services, item] })} /> : null}
        {!pending && editing?.kind === "addOn" ? <AddOnEditor key={editing.item.id}
          initial={editing.item} services={catalog.services} onCancel={() => setEditing(null)}
          onSave={(item) => save({ ...catalog, addOns: catalog.addOns.some((existing) => existing.id === item.id)
            ? catalog.addOns.map((existing) => existing.id === item.id ? item : existing)
            : [...catalog.addOns, item] })} /> : null}
        {!editing && !pending ? <>
          <View style={styles.between}><View style={styles.sectionTitleCopy}>
            <Text style={styles.heading}>Service offerings</Text>
            <Text style={styles.help}>Add and price the care services you provide.</Text>
          </View>
            {catalog.services.length ? <Pressable accessibilityRole="button" disabled={busy}
              onPress={() => { void beginService(); }} style={styles.addButton}>
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={styles.addButtonText}>Add service</Text>
            </Pressable> : null}</View>
          {!catalog.services.length ? <View style={styles.emptyState}>
            <View style={styles.emptyIcon}><Ionicons name="briefcase-outline" size={23} color={colors.primary} /></View>
            <Text style={styles.emptyTitle}>No services in your catalog yet</Text>
            <Text style={styles.help}>Create your first service, then add its description, pet types, and pricing.</Text>
            <PrimaryButton label="Add your first service" variant="outline" disabled={busy}
              onPress={() => { void beginService(); }} />
          </View> : null}
          {catalog.services.map((service) => <Pressable key={service.id} accessibilityRole="button"
            onPress={() => { setNotice(""); setEditing({ kind: "service", item: service }); }} style={styles.card}>
            <View style={styles.between}><Text style={styles.cardTitle}>{service.name}</Text>
              <Text style={service.active ? styles.active : styles.inactive}>{service.active ? "Active" : "Inactive"}</Text></View>
            <Text style={styles.help}>{advertisedPriceText(service.advertisedPrice)}
              {service.advertisedPrice?.method === "quotation" ? "" : service.advertisedBasis
                ? ` / ${service.advertisedBasis.join(" + ")}` : " · billing unresolved"}</Text>
            <Text style={styles.help} numberOfLines={2}>{service.description || "Description incomplete"}</Text>
            <Text style={styles.link}>Edit service</Text>
          </Pressable>)}
          <View style={styles.between}><View style={styles.sectionTitleCopy}>
            <Text style={styles.heading}>Additional Pricing Options</Text>
            <Text style={styles.help}>Adjust dog-size pricing, additional-pet fees, and service-specific overtime rates.</Text>
          </View>
            {!catalog.sizePolicies.some((policy) => policy.petType === "Dog") ?
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void enableDogPolicy(); }} style={styles.addButton}>
                <Ionicons name="add" size={18} color={colors.primary} />
                <Text style={styles.addButtonText}>Use approved bands</Text>
              </Pressable> : null}</View>
          {catalog.sizePolicies.filter((policy) => policy.petType === "Dog").map((policy) =>
            <View key={policy.id} style={styles.card}>
              {policy.bands.map((band) => <View key={band.label} style={styles.bandRow}>
                <Text style={styles.bandName}>{band.label}</Text>
                <Text style={styles.help}>&gt;{band.minKg} kg{band.maxKg === null ? " and up" : ` through ${band.maxKg} kg`}</Text>
              </View>)}
              <Text style={styles.bandNote}>Open a service above to adjust its size fees, or edit an overtime add-on below.</Text>
            </View>)}
          {additionalPricingAddOns.length ? <View style={styles.card}>
            <Text style={styles.heading}>Service-specific pricing</Text>
            <Text style={styles.help}>Additional-dog, additional-cat, overtime, transportation, and assessment pricing is configured here, separately from the two offered add-ons.</Text>
            {additionalPricingAddOns.map((addOn) => <Pressable key={addOn.id}
              accessibilityRole="button" onPress={() => { setNotice(""); setEditing({ kind: "addOn", item: addOn }); }}
              style={styles.pricingOptionRow}>
              <View style={styles.sectionTitleCopy}><Text style={styles.cardTitle}>{addOn.name}</Text>
                <Text style={styles.help}>{advertisedPriceText(addOn.advertisedPrice)}</Text></View>
              <Text style={styles.link}>Edit</Text>
            </Pressable>)}
          </View> : null}
          <View style={styles.between}><View style={styles.sectionTitleCopy}>
            <Text style={styles.heading}>Add-ons offered</Text>
            <Text style={styles.help}>Medication care, Premium add-ons, and Meet & Greet are offered as standard add-ons.</Text>
          </View>
            {offeredAddOns.length ? <Pressable accessibilityRole="button" disabled={busy}
              onPress={() => { void beginAddOn(); }} style={styles.addButton}>
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={styles.addButtonText}>Add extra</Text>
            </Pressable> : null}</View>
          {!offeredAddOns.length ? <View style={styles.emptyStateCompact}>
            <Text style={styles.help}>No standard add-ons configured.</Text>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void beginAddOn(); }} style={styles.addButton}>
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={styles.addButtonText}>Add your first extra</Text>
            </Pressable>
          </View> : null}
          {offeredAddOns.map((addOn) => <Pressable key={addOn.id} accessibilityRole="button"
            onPress={() => { setNotice(""); setEditing({ kind: "addOn", item: addOn }); }} style={styles.card}>
            <View style={styles.between}><Text style={styles.cardTitle}>{addOn.name}</Text>
              <Text style={addOn.active ? styles.active : styles.inactive}>{addOn.active ? "Active" : "Inactive"}</Text></View>
            <Text style={styles.help}>{advertisedPriceText(addOn.advertisedPrice)}
              {addOn.advertisedBasis ? ` / ${addOn.advertisedBasis.join(" + ")}` : ""}</Text>
            <Text style={styles.help}>{addOn.serviceIds.length} applicable service(s)
              {addOn.coverageRestriction ? ` · ${addOn.coverageRestriction}` : ""}</Text>
            <Text style={styles.link}>Edit add-on</Text>
          </Pressable>)}
        </> : null}
      </> : null}
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg }, eyebrow: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 12 },
  title: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 28 },
  heading: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 19 },
  catalogHeading: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  cardTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 16, flex: 1 },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input,
    backgroundColor: colors.background, color: colors.text, paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm, fontFamily: fontFamily.regular, fontSize: 14 },
  multiline: { minHeight: 88, textAlignVertical: "top" },
  price: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 17 },
  priceDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  caution: { color: colors.warning, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 19 },
  pricingGroup: { gap: spacing.xs, paddingTop: spacing.xs },
  pricingCategoryToggle: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
  pricingHeading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  rateField: { gap: spacing.xs },
  catalogMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  version: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 12 },
  directPricing: { color: colors.success, backgroundColor: colors.successSoft, borderRadius: radius.pill,
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs, fontFamily: fontFamily.bold, fontSize: 12 },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14, paddingVertical: spacing.xs },
  disabledLink: { opacity: 0.5 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md },
  pricingOptionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  sectionTitleCopy: { flex: 1, gap: spacing.xs },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.card, padding: spacing.lg, gap: spacing.sm },
  legacyCard: { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  legacyHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  legacyTitle: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 15 },
  legacyService: { paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs },
  legacyPrice: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  secondaryLink: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  addButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.button,
    borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  addButtonText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 13 },
  emptyState: { alignItems: "center", gap: spacing.md, padding: spacing.xl, borderRadius: radius.card,
    borderWidth: 1, borderStyle: "dashed", borderColor: colors.borderStrong, backgroundColor: colors.surface },
  emptyIcon: { width: 48, height: 48, borderRadius: radius.pill, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.primarySoft },
  emptyTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 16, textAlign: "center" },
  emptyStateCompact: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between",
    gap: spacing.md, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  bandRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md,
    paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
  bandName: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  bandNote: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, marginTop: spacing.xs },
  active: { color: colors.success, fontFamily: fontFamily.bold, fontSize: 12 },
  inactive: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
  errorCard: { backgroundColor: colors.errorSoft, borderRadius: radius.input, padding: spacing.md },
  error: { color: colors.error, fontFamily: fontFamily.semibold },
  notice: { color: colors.success, fontFamily: fontFamily.semibold },
});
