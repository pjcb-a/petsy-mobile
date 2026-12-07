import { useEffect, useState } from "react";

import { apiRequest } from "@/lib/api";
import type { Basis, Duration, Price } from "@/features/sitterWorkspace/catalogTypes";

export type EstimatePetRow = { id: string; position: number;
  petType: string | null; weightKg: number | null; sizeCategory: string | null };
export type EstimateInput = { providerId: string; serviceId: string; petIds: string[];
  dates: string[]; duration: Duration | null; visitsPerDate: number | null;
  addOns: { id: string; quantity: number; petIds: string[] | null;
    billableMinutes: number | null }[] };
export type EstimateResult = { estimateId: string | null;
  status: "estimate" | "quotation_required" | "incomplete_configuration" | "invalid_booking";
  reason: string | null;
  snapshot: { currency: "PHP"; catalogVersion: number; totalCentavos: number | null;
    indicativeRate: Price | null; dates: string[]; duration: Duration | null;
    pets: { id: string; petType: string; weightKg: number | null; sizeCategory: string | null;
      classification: string | null; sizeSurchargeCentavos: number | null }[];
    lines: { kind: "base" | "duration" | "size" | "add_on";
      id: string; label: string; petId: string | null; basis: Basis[];
      rateCentavos: number; quantityNumerator: number; quantityDenominator: number;
      amountCentavos: number }[] } };

export function pricingReviewKey(result: EstimateResult): string {
  const { catalogVersion, totalCentavos, indicativeRate, dates, duration, pets, lines } = result.snapshot;
  return JSON.stringify({ status: result.status, catalogVersion, totalCentavos,
    indicativeRate, dates, duration, pets, lines });
}

export function previewCatalogEstimate(input: EstimateInput) {
  return apiRequest<EstimateResult>("/v1/me/owner/estimate", {
    method: "POST", body: JSON.stringify({ ...input, persist: false }),
  });
}

export function useEstimatePets(enabled: boolean) {
  const [state, setState] = useState<{ pets: EstimatePetRow[]; loading: boolean; error: string }>(
    { pets: [], loading: enabled, error: "" });
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void apiRequest<{ pets: EstimatePetRow[] }>("/v1/me/owner/estimate-pets")
      .then((response) => { if (live) setState({ pets: response.pets, loading: false, error: "" }); })
      .catch(() => { if (live) setState({ pets: [], loading: false,
        error: "Pet details could not be loaded for an estimate." }); });
    return () => { live = false; };
  }, [enabled]);
  return enabled ? state : { pets: [], loading: false, error: "" };
}

export function useCatalogEstimate(input: EstimateInput | null) {
  const key = input ? JSON.stringify(input) : "";
  const [state, setState] = useState<{ key: string; result: EstimateResult | null;
    error: string }>({ key: "", result: null, error: "" });
  useEffect(() => {
    if (!key) return;
    let live = true;
    const timer = setTimeout(() => {
      void previewCatalogEstimate(JSON.parse(key) as EstimateInput)
        .then((result) => { if (live) setState({ key, result, error: "" }); })
        .catch((cause) => { if (live) setState({ key, result: null,
          error: cause instanceof Error ? cause.message : "Estimate unavailable." }); });
    }, 300);
    return () => { live = false; clearTimeout(timer); };
  }, [key]);
  return !key ? { result: null, loading: false, error: "" }
    : state.key === key ? { result: state.result, loading: false, error: state.error }
      : { result: null, loading: true, error: "" };
}

export function saveCatalogEstimate(input: EstimateInput) {
  return apiRequest<EstimateResult>("/v1/me/owner/estimate", {
    method: "POST", body: JSON.stringify({ ...input, persist: true }),
  });
}
