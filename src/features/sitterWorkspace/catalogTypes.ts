import { DOG_WEIGHT_BANDS } from "@/features/profiles/petWeight";

export type PriceMethod = "fixed" | "starting" | "range" | "quotation";
export type Price = { method: "fixed"; amountCentavos: number } |
  { method: "starting"; fromCentavos: number } |
  { method: "range"; minCentavos: number; maxCentavos: number } |
  { method: "quotation" };
export type Basis = "pet" | "hour" | "visit" | "night" | "day" | "booking";
export type Duration = { value: number; unit: "minute" | "hour" | "day" | "night" };
export type SizeFee = { policyId: string; bandLabel: string; state: "unconfigured" | "not_applicable" } |
  { policyId: string; bandLabel: string; state: "configured"; method: "fixed_amount";
    amountCentavos: number; billingBasis: Basis[] };
export type AdditionalPetFee = { state: "unconfigured" | "not_applicable" } |
  { state: "configured"; method: "fixed_amount"; amountCentavos: number;
    billingBasis: Basis[]; petTypes: ("Dog" | "Cat" | "Other")[] };
export type SizePolicy = { id: string; petType: "Dog" | "Cat" | "Other"; active: boolean;
  bands: { label: string; minKg: number; minInclusive: boolean; maxKg: number | null; maxInclusive: boolean }[] };
export type CatalogService = { id: string; name: string; description: string; imagePaths: string[];
  petTypes: ("Dog" | "Cat" | "Other")[] | null; durationOptions: Duration[];
  durationPrices: { duration: Duration; advertisedPrice: Price; advertisedBasis: Basis[] | null;
    chargeBasis: Basis[] | null }[];
  active: boolean; advertisedPrice: Price | null; advertisedBasis: Basis[] | null;
  chargeBasis: Basis[] | null; coverageRestriction: string | null;
  sizeSurcharges: SizeFee[]; additionalPetFee?: AdditionalPetFee;
  requireNondecreasingSizeFees: boolean };
export type CatalogAddOn = { id: string; name: string; description: string;
  kind: "standard" | "overtime"; advertisedPrice: Price | null;
  advertisedBasis: Basis[] | null; chargeBasis: Basis[] | null;
  serviceIds: string[]; quantityLimit: { min: number; max: number } | null;
  coverageRestriction: string | null; active: boolean };
export type ProviderCatalog = { providerId: string; version: number; currency: "PHP";
  source: "authorized" | "mock"; sizePolicies: SizePolicy[];
  services: CatalogService[]; addOns: CatalogAddOn[] };

export const DOG_BANDS = DOG_WEIGHT_BANDS.map((band) => ({
  label: band.label, minKg: band.minExclusive, minInclusive: false,
  maxKg: band.maxInclusive, maxInclusive: band.maxInclusive !== null,
}));

export function parsePesos(text: string): number | null {
  const value = text.trim();
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(value)) return null;
  const [pesos, cents = ""] = value.split(".");
  const amount = Number(pesos) * 100 + Number(cents.padEnd(2, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
}

export const pesosText = (centavos: number | null) => centavos === null ? "" :
  (centavos / 100).toFixed(2);

export function advertisedPriceText(price: Price | null): string {
  if (!price) return "Price incomplete";
  if (price.method === "quotation") return "Quote required";
  if (price.method === "fixed") return `₱${pesosText(price.amountCentavos)}`;
  if (price.method === "starting") return `From ₱${pesosText(price.fromCentavos)}`;
  return `₱${pesosText(price.minCentavos)}–₱${pesosText(price.maxCentavos)}`;
}

