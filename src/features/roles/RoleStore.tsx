import AsyncStorage from "@react-native-async-storage/async-storage";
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
import { isBackendConfigured, isBackendRequested } from "@/lib/backendConfig";

export const ROLE_STORAGE_KEY = "@petsy/active-role/v1";
export const LOCAL_ACCOUNT_STORAGE_KEY = "@petsy/local-account-id/v1";

export type AppRole = "owner" | "sitter" | "pet-business";

function isAppRole(value: unknown): value is AppRole {
  return value === "owner" || value === "sitter" || value === "pet-business";
}

type RoleStoreValue = {
  role: AppRole | null;
  accountId: string | null;
  activeSitterId: string;
  isReady: boolean;
  error: string | null;
  chooseRole: (role: AppRole) => Promise<void>;
  finishReset: () => void;
  retryLoad: () => Promise<void>;
};

const RoleContext = createContext<RoleStoreValue | null>(null);

export function RoleProvider({ children }: PropsWithChildren) {
  const { user, isReady: authReady } = useAuth();
  const [role, setRole] = useState<AppRole | null>(null);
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
      if (isBackendRequested) {
        if (!isBackendConfigured) throw new Error("Incomplete backend configuration");
        if (!user) {
          if (version === loadVersion.current) {
            setRole(null);
            setAccountId(null);
          }
        } else {
          const account = await apiRequest<{ accountId: string; role: unknown }>("/v1/me");
          if (account.accountId !== user.id || (account.role !== null && !isAppRole(account.role)))
            throw new Error("Invalid account role");
          if (version === loadVersion.current) {
            setRole(account.role);
            setAccountId(account.accountId);
          }
        }
        if (version === loadVersion.current) setActiveSitterId(CURRENT_SITTER_ID);
        return;
      }
      const stored = await AsyncStorage.getItem(ROLE_STORAGE_KEY);
      if (
        stored !== null &&
        stored !== "owner" &&
        stored !== "sitter" &&
        stored !== "pet-business"
      ) {
        throw new Error("Invalid saved role");
      }
      let localAccountId = await AsyncStorage.getItem(
        LOCAL_ACCOUNT_STORAGE_KEY,
      );
      if (!localAccountId) {
        localAccountId = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        await AsyncStorage.setItem(LOCAL_ACCOUNT_STORAGE_KEY, localAccountId);
      }
      if (version === loadVersion.current) {
        setRole(stored);
        setAccountId(localAccountId);
        setActiveSitterId(CURRENT_SITTER_ID);
      }
    } catch {
      if (version === loadVersion.current) {
        setRole(null);
        setAccountId(null);
        setError(isBackendRequested
          ? "Your account could not be loaded. Please try again."
          : "Your last role could not be loaded. Choose how to continue.");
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

  const chooseRole = useCallback(async (nextRole: AppRole) => {
    setError(null);
    try {
      if (!isAppRole(nextRole)) throw new Error("Invalid account role");
      if (role === nextRole) return;
      if (isBackendRequested) {
        if (!isBackendConfigured) throw new Error("Incomplete backend configuration");
        if (!user) throw new Error("Sign in before choosing an account type");
        const account = await apiRequest<{ accountId: string; role: unknown }>("/v1/me/role", {
          method: "PUT", body: JSON.stringify({ role: nextRole }),
        });
        if (account.accountId !== user.id || account.role !== nextRole) throw new Error("Invalid account role");
      } else await AsyncStorage.setItem(ROLE_STORAGE_KEY, nextRole);
      setRole(nextRole);
    } catch {
      const message = "Could not open this workspace. Please try again.";
      setError(message);
      throw new Error(message);
    }
  }, [role, user]);

  const finishReset = useCallback(() => {
    setRole(null);
    setActiveSitterId(CURRENT_SITTER_ID);
    setError(null);
  }, []);

  const value = useMemo(
    () => ({
      role: isBackendRequested && (!authReady || loadedUserId !== (user?.id ?? null)) ? null : role,
      accountId: isBackendRequested && (!authReady || loadedUserId !== (user?.id ?? null)) ? null : accountId,
      activeSitterId,
      isReady: isReady && (!isBackendRequested || (authReady && loadedUserId === (user?.id ?? null))),
      error,
      chooseRole,
      finishReset,
      retryLoad,
    }),
    [role, accountId, activeSitterId, isReady, authReady, loadedUserId, user, error, chooseRole, finishReset, retryLoad],
  );
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const value = useContext(RoleContext);
  if (!value) throw new Error("useRole must be used inside RoleProvider.");
  return value;
}
