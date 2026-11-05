import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { apiRequest } from "@/lib/api";
import { isBackendConfigured } from "@/lib/backendConfig";

import type { BusinessProfile } from "./model";
import { resolveBusinessImages } from "./businessImageStorage";
import { demoBusinesses } from "./demoBusinesses";

type DirectoryValue = {
  businesses: BusinessProfile[];
  isReady: boolean;
  error: string | null;
  retryLoad: () => Promise<void>;
};

const DirectoryContext = createContext<DirectoryValue | null>(null);

export function BusinessDirectoryProvider({ children }: PropsWithChildren) {
  const { accountId } = useRole();
  const { business } = useProfiles();
  const [remote, setRemote] = useState<BusinessProfile[]>([]);
  const [isReady, setIsReady] = useState(!isBackendConfigured);
  const [error, setError] = useState<string | null>(null);

  const retryLoad = useCallback(async () => {
    if (!isBackendConfigured || !accountId) return;
    setIsReady(false);
    setError(null);
    try {
      const result = await apiRequest<{ businesses: BusinessProfile[] }>("/v1/businesses");
      const resolved = await Promise.allSettled(result.businesses.map(resolveBusinessImages));
      setRemote(result.businesses.map((item, index) =>
        resolved[index].status === "fulfilled" ? resolved[index].value ?? item : item));
      setIsReady(true);
    } catch {
      setError("Businesses could not be loaded. Please try again.");
      setIsReady(true);
    }
  }, [accountId]);

  useEffect(() => {
    const timer = setTimeout(() => { void retryLoad(); }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad, business]);

  const businesses = useMemo(() => {
    if (!accountId) return demoBusinesses;
    if (!isBackendConfigured) return business ? [business, ...demoBusinesses] : demoBusinesses;
    return remote.map((item) => item.id === business?.id ? business : item);
  }, [remote, business, accountId]);
  const value = useMemo(() => ({ businesses, isReady: !accountId || isReady, error: accountId ? error : null, retryLoad }), [businesses, isReady, error, retryLoad, accountId]);
  return <DirectoryContext.Provider value={value}>{children}</DirectoryContext.Provider>;
}

export function useBusinessDirectory() {
  const value = useContext(DirectoryContext);
  if (!value) throw new Error("useBusinessDirectory must be used inside BusinessDirectoryProvider.");
  return value;
}
