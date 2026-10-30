import { useMemo } from "react";

import { useProfiles } from "@/features/profiles/ProfileStore";

export function useBusinesses() {
  const { business } = useProfiles();
  return useMemo(() => business ? [business] : [], [business]);
}
