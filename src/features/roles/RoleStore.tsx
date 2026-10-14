import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PropsWithChildren } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { CURRENT_SITTER_ID } from "@/features/sitters/sampleSitters";

export const ROLE_STORAGE_KEY = "@petsy/active-role/v1";
export const LOCAL_ACCOUNT_STORAGE_KEY = "@petsy/local-account-id/v1";

export type AppRole = "owner" | "sitter" | "pet-business";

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
  const [role, setRole] = useState<AppRole | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [activeSitterId, setActiveSitterId] = useState(CURRENT_SITTER_ID);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const retryLoad = useCallback(async () => {
    setError(null);
    try {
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
      setRole(stored);
      setAccountId(localAccountId);
      setActiveSitterId(CURRENT_SITTER_ID);
    } catch {
      setRole(null);
      setAccountId(null);
      setError("Your last role could not be loaded. Choose how to continue.");
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void retryLoad();
    }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad]);

  const chooseRole = useCallback(async (nextRole: AppRole) => {
    setError(null);
    try {
      await AsyncStorage.setItem(ROLE_STORAGE_KEY, nextRole);
      setRole(nextRole);
    } catch {
      setError("Could not save your role. Please try again.");
      throw new Error("Could not save role");
    }
  }, []);

  const finishReset = useCallback(() => {
    setRole(null);
    setActiveSitterId(CURRENT_SITTER_ID);
    setError(null);
  }, []);

  const value = useMemo(
    () => ({
      role,
      accountId,
      activeSitterId,
      isReady,
      error,
      chooseRole,
      finishReset,
      retryLoad,
    }),
    [role, accountId, activeSitterId, isReady, error, chooseRole, finishReset, retryLoad],
  );
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const value = useContext(RoleContext);
  if (!value) throw new Error("useRole must be used inside RoleProvider.");
  return value;
}
