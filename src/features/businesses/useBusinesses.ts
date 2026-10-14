import { useMemo } from "react";

import { useProfiles } from "@/features/profiles/ProfileStore";

import { seedBusinesses } from "./seedBusinesses";

export function useBusinesses() {
  const { business } = useProfiles();
  return useMemo(() => business ? [business, ...seedBusinesses] : seedBusinesses, [business]);
}
