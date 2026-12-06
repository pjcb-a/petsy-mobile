import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ProfileImage } from "@/features/profiles/ProfileImage";
import { signedProviderProfileImageUrl } from "@/features/profiles/providerProfileImageStorage";
import { advertisedPriceText, type CatalogAddOn, type CatalogService, type SizePolicy } from "@/features/sitterWorkspace/catalogTypes";
import { publicApiRequest } from "@/lib/api";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

export type PublicCatalogService = Pick<CatalogService,
  "id" | "name" | "description" | "imagePaths" | "petTypes" | "durationOptions" |
  "advertisedPrice" | "advertisedBasis" | "coverageRestriction" | "sizeSurcharges" |
  "additionalPetFee"> & {
    durationPrices: { duration: CatalogService["durationOptions"][number];
      advertisedPrice: CatalogService["advertisedPrice"]; advertisedBasis: CatalogService["advertisedBasis"] }[];
    sizeFeeMayApply: boolean; bookingAvailable: boolean;
  };
export type PublicAddOn = Pick<CatalogAddOn, "id" | "name" | "description" | "kind" |
  "advertisedPrice" | "advertisedBasis" | "serviceIds" | "coverageRestriction" | "quantityLimit">;
export type PublicCatalog = { providerId: string; version: number;
  services: PublicCatalogService[]; addOns: PublicAddOn[]; sizePolicies: SizePolicy[] };

export function usePublicProviderCatalog(sitterId: string) {
  const [result, setResult] = useState<{ id: string; catalog: PublicCatalog | null;
    ready: boolean; error: string }>({ id: "", catalog: null, ready: false, error: "" });
  const validId = /^sitter-[0-9a-f-]{36}$/i.test(sitterId);
  useEffect(() => {
    let live = true;
    if (!validId) return () => { live = false; };
    void publicApiRequest<{ catalog: PublicCatalog }>(`/v1/sitters/${encodeURIComponent(sitterId)}/catalog`)
      .then((response) => { if (live) setResult({ id: sitterId, catalog: response.catalog,
        ready: true, error: "" }); })
      .catch((cause) => { if (live) setResult({ id: sitterId, catalog: null, ready: true,
        error: cause instanceof Error && cause.message.includes("unavailable") ? "" :
          "Provider services could not be loaded." }); });
    return () => { live = false; };
  }, [sitterId, validId]);
  return !validId ? { catalog: null, ready: true, error: "" }
    : result.id === sitterId ? result : { catalog: null, ready: false, error: "" };
}

function PriceLabel({ service }: { service: Pick<CatalogService, "advertisedPrice" | "advertisedBasis"> }) {
  const unit = service.advertisedBasis?.join(" + ");
  return <>
    <Text style={styles.price}>{service.advertisedPrice?.method === "fixed" ? "Fixed price: "
      : service.advertisedPrice?.method === "range" ? "Price range: " : ""}
      {advertisedPriceText(service.advertisedPrice)}</Text>
    {unit ? <Text style={styles.detail}>Advertised per {unit.replace("booking", "fixed charge")}</Text>
      : service.advertisedPrice?.method !== "quotation" ?
        <Text style={styles.caution}>Advertised billing unit requires confirmation.</Text> : null}
    {service.advertisedPrice?.method === "starting" || service.advertisedPrice?.method === "range" ?
      <Text style={styles.detail}>The final charge may differ from the advertised amount.</Text> : null}
  </>;
}

function ServiceCard({ service, onRequest, canRequest }: { service: PublicCatalogService;
  onRequest: (id: string) => void; canRequest: boolean }) {
  const [imageUrl, setImageUrl] = useState<string>();
  const imagePath = service.imagePaths[0];
  useEffect(() => {
    let live = true;
    if (imagePath) void signedProviderProfileImageUrl(imagePath).then((url) => {
      if (live) setImageUrl(url);
    }).catch(() => { if (live) setImageUrl(undefined); });
    return () => { live = false; };
  }, [imagePath]);
  return <View style={styles.card}>
    <View style={styles.headingRow}>
      {imagePath ? <ProfileImage uri={imageUrl} name={service.name} kind="sitter" size={62} />
        : <Ionicons name="paw-outline" size={28} color={colors.primary} />}
      <Text style={styles.cardTitle}>{service.name}</Text>
    </View>
    <Text style={styles.detail}>{service.description}</Text>
    <Text style={styles.detail}>For: {service.petTypes?.join(", ") || "Confirm with provider"}</Text>
    {service.durationOptions.length ? <Text style={styles.detail}>Options: {service.durationOptions.map((duration) =>
      `${duration.value} ${duration.unit}${duration.value === 1 ? "" : "s"}`).join(", ")}</Text> : null}
    <PriceLabel service={service} />
    {service.durationPrices.map((price) => <View key={`${price.duration.value}:${price.duration.unit}`}>
      <Text style={styles.detail}>{price.duration.value} {price.duration.unit}: {advertisedPriceText(price.advertisedPrice)}
        {price.advertisedBasis ? ` / ${price.advertisedBasis.join(" + ")}` : " · unit to confirm"}</Text>
    </View>)}
    {service.coverageRestriction ? <Text style={styles.caution}>Coverage: {service.coverageRestriction}</Text> : null}
    {service.sizeSurcharges.filter((fee) => fee.state === "configured").map((fee) =>
      <Text key={`${fee.policyId}:${fee.bandLabel}`} style={styles.detail}>
        {fee.bandLabel} size fee: ₱{(fee.amountCentavos / 100).toFixed(2)} / {fee.billingBasis.join(" + ")}
      </Text>)}
    {service.sizeFeeMayApply ?
      <Text style={styles.caution}>Size fees depend on each pet&apos;s measured weight and the applicable provider rule.</Text> : null}
    {service.additionalPetFee?.state === "configured" ? <Text style={styles.caution}>
      Additional-pet policy: ₱{(service.additionalPetFee.amountCentavos / 100).toFixed(2)} / {service.additionalPetFee.billingBasis.join(" + ")} for {service.additionalPetFee.petTypes.join(", ")}. This fee is not included in automatic estimates yet.
    </Text> : null}
    {service.bookingAvailable && canRequest ? <Pressable accessibilityRole="button" onPress={() => onRequest(service.id)}
      style={styles.action}><Text style={styles.actionText}>Request this service</Text></Pressable>
      : <Text style={styles.caution}>{service.bookingAvailable
        ? "A Pet Owner account is required to request this service."
        : "Booking requests for this service are not available yet."}</Text>}
  </View>;
}

export function PublicProviderCatalog({ catalog, onRequest, canRequest }: {
  catalog: PublicCatalog; onRequest: (serviceId: string) => void; canRequest: boolean;
}) {
  const dogPolicy = catalog.sizePolicies.find((policy) => policy.petType === "Dog" && policy.active);
  return <View style={styles.section}>
    <Text style={styles.sectionTitle}>Provider services & advertised rates</Text>
    {!catalog.services.length ? <Text style={styles.detail}>No active catalog services are published.</Text> : null}
    {catalog.services.map((service) => <ServiceCard key={service.id} service={service}
      onRequest={onRequest} canRequest={canRequest} />)}
    {catalog.services.length ? <Text style={styles.detail}>Final estimates can depend on pet size, duration, selected services, and extras. Advertised figures are not a confirmed total.</Text> : null}
    {dogPolicy ? <View style={styles.card} accessibilityLabel="Pet Size Guide for dogs, based on measured kilograms">
      <Text style={styles.cardTitle}>Pet Size Guide · dogs</Text>
      <Text style={styles.detail}>Measured weight determines the band. Breed alone does not set a size or price; these dog rules do not apply to other pets.</Text>
      {dogPolicy.bands.map((band) => <Text key={band.label} style={styles.detail}>
        {band.label}: greater than {band.minKg} kg{band.maxKg === null ? "" : ` through ${band.maxKg} kg`}
      </Text>)}
    </View> : null}
    {catalog.addOns.length ? <View style={styles.card}>
      <Text style={styles.cardTitle}>Add-ons & extras</Text>
      {catalog.addOns.map((addOn) => <View key={addOn.id} style={styles.extra}>
        <Text style={styles.extraTitle}>{addOn.name}</Text>
        <Text style={styles.detail}>{addOn.description}</Text>
        <PriceLabel service={addOn} />
        <Text style={styles.detail}>Available with: {catalog.services.filter((service) =>
          addOn.serviceIds.includes(service.id)).map((service) => service.name).join(", ")}</Text>
        {addOn.coverageRestriction ? <Text style={styles.caution}>Only in: {addOn.coverageRestriction}</Text> : null}
        {addOn.kind === "overtime" ? <Text style={styles.detail}>Extra time only; never added automatically.</Text> : null}
      </View>)}
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginTop: spacing.xxxl },
  sectionTitle: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 20 },
  card: { gap: spacing.sm, padding: spacing.lg, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.card, backgroundColor: colors.surface },
  headingRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  cardTitle: { flex: 1, color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  detail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  price: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 17 },
  caution: { color: colors.warning, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 19 },
  action: { minHeight: 44, justifyContent: "center", alignItems: "center", backgroundColor: colors.primary,
    borderRadius: radius.pill, marginTop: spacing.xs },
  actionText: { color: colors.surface, fontFamily: fontFamily.bold, fontSize: 14 },
  extra: { gap: spacing.xs, borderTopWidth: 1, borderColor: colors.border, paddingTop: spacing.md },
  extraTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 15 },
});
