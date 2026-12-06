import type { PropsWithChildren } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { CURRENT_SITTER_ID } from "@/features/sitters/localSitter";
import { useAuth } from "@/features/auth/AuthStore";
import { apiRequest } from "@/lib/api";
import { isBackendConfigured } from "@/lib/backendConfig";

export const ROLE_STORAGE_KEY = "@petsy/active-role/v1";
export type AppRole = "owner" | "sitter" | "pet-business" | "admin";

export function workspaceForRole(value: unknown): AppRole | null {
  if (value === "pet_owner") return "owner";
  if (value === "pet_sitter") return "sitter";
  if (value === "pet_business_owner") return "pet-business";
  if (value === "admin") return "admin";
  return null;
}

type RoleStoreValue = {
  role: AppRole | null;
  restricted: boolean;
  providerOperational: boolean;
  providerPublicEligible: boolean;
  providerClassification: "independent" | "organization" | null;
  accountId: string | null;
  activeSitterId: string;
  isReady: boolean;
  error: string | null;
  retryLoad: () => Promise<void>;
};

const RoleContext = createContext<RoleStoreValue | null>(null);

export function RoleProvider({ children }: PropsWithChildren) {
  const { user, isReady: authReady } = useAuth();
  const [role, setRole] = useState<AppRole | null>(null);
  const [restricted, setRestricted] = useState(false);
  const [providerOperational, setProviderOperational] = useState(false);
  const [providerPublicEligible, setProviderPublicEligible] = useState(false);
  const [providerClassification, setProviderClassification] = useState<"independent" | "organization" | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [activeSitterId, setActiveSitterId] = useState(CURRENT_SITTER_ID);
  const [isReady, setIsReady] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadVersion = useRef(0);

  const retryLoad = useCallback(async () => {
    if (!authReady) return;
    const version = ++loadVersion.current;
    setIsReady(false);
    setError(null);
    try {
      if (!isBackendConfigured) throw new Error("Incomplete backend configuration");
      if (!user) {
        if (version === loadVersion.current) {
          setRole(null);
          setAccountId(null);
          setRestricted(false);
          setProviderOperational(false);
          setProviderPublicEligible(false);
          setProviderClassification(null);
        }
      } else {
        const account = await apiRequest<{
          accountId: string; role: unknown; restricted: boolean; providerOperational: boolean;
          providerPublicEligible?: boolean;
          providerClassification?: unknown;
        }>("/v1/me");
        const workspace = workspaceForRole(account.role);
        if (account.accountId !== user.id || (account.role !== null && !workspace))
          throw new Error("Invalid account role");
        if (version === loadVersion.current) {
          setRole(workspace);
          setAccountId(account.accountId);
          setRestricted(account.restricted);
          setProviderOperational(account.providerOperational);
          setProviderPublicEligible(Boolean(account.providerPublicEligible));
          setProviderClassification(account.providerClassification === "independent" || account.providerClassification === "organization"
            ? account.providerClassification : null);
        }
      }
      if (version === loadVersion.current) setActiveSitterId(CURRENT_SITTER_ID);
    } catch {
      if (version === loadVersion.current) {
        setRole(null);
        setAccountId(null);
        setRestricted(false);
        setProviderOperational(false);
        setProviderPublicEligible(false);
        setProviderClassification(null);
        setError("Your account could not be loaded. Please try again.");
      }
    } finally {
      if (version === loadVersion.current) {
        setLoadedUserId(user?.id ?? null);
        setIsReady(true);
      }
    }
  }, [authReady, user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void retryLoad();
    }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad]);

  const value = useMemo(
    () => ({
      role: !authReady || loadedUserId !== (user?.id ?? null) ? null : role,
      accountId: !authReady || loadedUserId !== (user?.id ?? null) ? null : accountId,
      restricted,
      providerOperational,
      providerPublicEligible,
      providerClassification,
      activeSitterId,
      isReady: isReady && authReady && loadedUserId === (user?.id ?? null),
      error,
      retryLoad,
    }),
    [role, accountId, restricted, providerOperational, providerPublicEligible, providerClassification, activeSitterId, isReady, authReady, loadedUserId, user, error, retryLoad],
  );
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const value = useContext(RoleContext);
  if (!value) throw new Error("useRole must be used inside RoleProvider.");
  return value;
}
