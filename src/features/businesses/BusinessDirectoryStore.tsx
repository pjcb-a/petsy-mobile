import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { useProfiles } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { apiRequest, publicApiRequest } from "@/lib/api";
import { isBackendConfigured } from "@/lib/backendConfig";

import type { BusinessProfile } from "./model";
import { resolveBusinessImages, resolveBusinessLogo } from "./businessImageStorage";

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
    setIsReady(false);
    setError(null);
    if (!isBackendConfigured) {
      setRemote([]);
      setError("Petsy is not connected to its API. Check the frontend configuration.");
      setIsReady(true);
      return;
    }
    try {
      const result = accountId
        ? await apiRequest<{ businesses: BusinessProfile[] }>("/v1/businesses")
        : await publicApiRequest<{ businesses: BusinessProfile[] }>("/v1/businesses");
      if (!accountId) {
        setRemote(await Promise.all(result.businesses.map(resolveBusinessLogo)));
        setIsReady(true);
        return;
      }
      const resolved = await Promise.allSettled(result.businesses.map(resolveBusinessImages));
      setRemote(await Promise.all(result.businesses.map((item, index) =>
        resolved[index].status === "fulfilled" ? resolved[index].value ?? item : resolveBusinessLogo(item))));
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
    if (!accountId) return remote;
    if (!isBackendConfigured) return [];
    return remote.map((item) => item.id === business?.id ? business : item);
  }, [remote, business, accountId]);
  const value = useMemo(() => ({ businesses, isReady, error, retryLoad }), [businesses, isReady, error, retryLoad]);
  return <DirectoryContext.Provider value={value}>{children}</DirectoryContext.Provider>;
}

export function useBusinessDirectory() {
  const value = useContext(DirectoryContext);
  if (!value) throw new Error("useBusinessDirectory must be used inside BusinessDirectoryProvider.");
  return value;
}
