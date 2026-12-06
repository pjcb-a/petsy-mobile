import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { useRole } from "@/features/roles/RoleStore";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { formatPeso } from "@/features/sitters/model";
import { apiRequest } from "@/lib/api";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

import { AddOnEditor } from "./AddOnEditor";
import { ServiceEditor } from "./ServiceEditor";
import { DOG_BANDS, advertisedPriceText, type CatalogAddOn, type CatalogService,
  type ProviderCatalog } from "./catalogTypes";

type Editing = { kind: "service"; item: CatalogService } | { kind: "addOn"; item: CatalogAddOn } | null;

export function ServicesScreen() {
  const { accountId, providerClassification } = useRole();
  const { sitter: profile } = useProfiles();
  const existingServices: { name: string; description: string; price?: number; unit?: string }[] =
    providerClassification === "independent" ? profile?.listing?.services ?? []
      : providerClassification === "organization" && profile && "services" in profile &&
        Array.isArray(profile.services) ? profile.services as { name: string; description: string }[] : [];
  const [catalog, setCatalog] = useState<ProviderCatalog | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true); setError("");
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
    const result = await apiRequest<{ catalog: ProviderCatalog }>("/v1/me/sitter/catalog", {
      method: "PUT", body: JSON.stringify({ expectedVersion: catalog.version,
        catalog: { services: next.services, sizePolicies: next.sizePolicies, addOns: next.addOns } }),
    });
    setCatalog(result.catalog);
    setEditing(null);
    setNotice("Catalog version saved. Existing bookings retain their recorded prices.");
  }

  async function beginService() {
    setError(""); setBusy(true);
    try {
      const id = await newId();
      setEditing({ kind: "service", item: { id, name: "", description: "", imagePaths: [],
        petTypes: null, durationOptions: [], durationPrices: [], active: false,
        advertisedPrice: null, advertisedBasis: null, chargeBasis: null,
        coverageRestriction: null, sizeSurcharges: [], requireNondecreasingSizeFees: false } });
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
      <Text style={styles.help}>Manage your provider catalog. Prices here do not change confirmed bookings or enable automatic booking charges.</Text>
      {error ? <View style={styles.errorCard}><Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={() => { void load(); }}><Text style={styles.link}>Retry</Text></Pressable>
      </View> : null}
      {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
      {catalog ? <>
        <Text style={styles.version}>Catalog version {catalog.version || "not saved"}</Text>
        {existingServices.length ? <View style={styles.card}>
          <Text style={styles.heading}>Existing profile services</Text>
          <Text style={styles.help}>These belong to the current provider profile. Existing booking requests use the legacy sitter service configuration until V2 booking rules are approved.</Text>
          {existingServices.map((service, index) => <View key={`${service.name}:${index}`}>
            <Text style={styles.cardTitle}>{service.name}</Text>
            <Text style={styles.help}>{service.description}</Text>
            {typeof service.price === "number" ? <Text style={styles.help}>
              {formatPeso(service.price)} / {service.unit}</Text> : null}
          </View>)}
          {providerClassification === "independent" ? <Pressable accessibilityRole="button"
            onPress={() => router.push("/setup-profile")}><Text style={styles.link}>Edit current booking services</Text></Pressable> : null}
        </View> : null}
        {editing?.kind === "service" ? <ServiceEditor key={editing.item.id}
          initial={editing.item} accountId={accountId ?? ""}
          dogPolicy={catalog.sizePolicies.find((policy) => policy.petType === "Dog" && policy.active) ?? null}
          onCancel={() => setEditing(null)}
          onSave={(item) => save({ ...catalog, services: catalog.services.some((existing) => existing.id === item.id)
            ? catalog.services.map((existing) => existing.id === item.id ? item : existing)
            : [...catalog.services, item] })} /> : null}
        {editing?.kind === "addOn" ? <AddOnEditor key={editing.item.id}
          initial={editing.item} services={catalog.services} onCancel={() => setEditing(null)}
          onSave={(item) => save({ ...catalog, addOns: catalog.addOns.some((existing) => existing.id === item.id)
            ? catalog.addOns.map((existing) => existing.id === item.id ? item : existing)
            : [...catalog.addOns, item] })} /> : null}
        {!editing ? <>
          <View style={styles.between}><Text style={styles.heading}>Service offerings</Text>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void beginService(); }}>
              <Text style={styles.link}>Add service</Text></Pressable></View>
          {!catalog.services.length ? <Text style={styles.help}>No services in this catalog yet.</Text> : null}
          {catalog.services.map((service) => <Pressable key={service.id} accessibilityRole="button"
            onPress={() => { setNotice(""); setEditing({ kind: "service", item: service }); }} style={styles.card}>
            <View style={styles.between}><Text style={styles.cardTitle}>{service.name}</Text>
              <Text style={service.active ? styles.active : styles.inactive}>{service.active ? "Active" : "Inactive"}</Text></View>
            <Text style={styles.help}>{advertisedPriceText(service.advertisedPrice)}
              {service.advertisedBasis ? ` / ${service.advertisedBasis.join(" + ")}` : " · billing unresolved"}</Text>
            <Text style={styles.help} numberOfLines={2}>{service.description || "Description incomplete"}</Text>
            <Text style={styles.link}>Edit service</Text>
          </Pressable>)}
          <View style={styles.between}><Text style={styles.heading}>Dog size rules</Text>
            {!catalog.sizePolicies.some((policy) => policy.petType === "Dog") ?
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void enableDogPolicy(); }}>
                <Text style={styles.link}>Use approved bands</Text></Pressable> : null}</View>
          {catalog.sizePolicies.filter((policy) => policy.petType === "Dog").map((policy) =>
            <View key={policy.id} style={styles.card}>{policy.bands.map((band) =>
              <Text key={band.label} style={styles.help}>{band.label}: &gt;{band.minKg} kg
                {band.maxKg === null ? "" : ` through ${band.maxKg} kg`}</Text>)}
              <Text style={styles.help}>Set additional fees separately within each service.</Text></View>)}
          <View style={styles.between}><Text style={styles.heading}>Add-ons & extras</Text>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void beginAddOn(); }}>
              <Text style={styles.link}>Add extra</Text></Pressable></View>
          {!catalog.addOns.length ? <Text style={styles.help}>No add-ons configured. Extras are never available automatically.</Text> : null}
          {catalog.addOns.map((addOn) => <Pressable key={addOn.id} accessibilityRole="button"
            onPress={() => { setNotice(""); setEditing({ kind: "addOn", item: addOn }); }} style={styles.card}>
            <View style={styles.between}><Text style={styles.cardTitle}>{addOn.name}</Text>
              <Text style={addOn.active ? styles.active : styles.inactive}>{addOn.active ? "Active" : "Inactive"}</Text></View>
            <Text style={styles.help}>{advertisedPriceText(addOn.advertisedPrice)}</Text>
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
  cardTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 16, flex: 1 },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21 },
  version: { color: colors.textMuted, fontFamily: fontFamily.semibold, fontSize: 12 },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14, paddingVertical: spacing.xs },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.card, padding: spacing.lg, gap: spacing.sm },
  active: { color: colors.success, fontFamily: fontFamily.bold, fontSize: 12 },
  inactive: { color: colors.textMuted, fontFamily: fontFamily.bold, fontSize: 12 },
  errorCard: { backgroundColor: colors.errorSoft, borderRadius: radius.input, padding: spacing.md },
  error: { color: colors.error, fontFamily: fontFamily.semibold },
  notice: { color: colors.success, fontFamily: fontFamily.semibold },
});
