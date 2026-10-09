import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { PropsWithChildren } from "react";

const STORAGE_KEY = "@petsy/care-request-drafts/v1";

export type RequestDraftInput = {
  sitterId: string;
  sitterName: string;
  serviceName: string;
  petCount: number;
  petDetails: string;
  startDate: string;
  endDate: string;
  timePreference: string;
  careNotes: string;
  introPreferred: boolean;
};

export type CareRequestDraft = RequestDraftInput & {
  id: string;
  createdAt: string;
};

type RequestStoreValue = {
  drafts: CareRequestDraft[];
  isReady: boolean;
  storageError: string | null;
  saveDraft: (input: RequestDraftInput) => Promise<CareRequestDraft>;
  deleteDraft: (id: string) => Promise<void>;
  retryLoad: () => Promise<void>;
};

const RequestStoreContext = createContext<RequestStoreValue | null>(null);

function isStoredDraft(value: unknown): value is CareRequestDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Record<string, unknown>;
  return (
    typeof draft.id === "string" &&
    typeof draft.createdAt === "string" &&
    typeof draft.sitterId === "string" &&
    typeof draft.sitterName === "string" &&
    typeof draft.serviceName === "string" &&
    typeof draft.petCount === "number" &&
    Number.isInteger(draft.petCount) &&
    typeof draft.petDetails === "string" &&
    typeof draft.startDate === "string" &&
    typeof draft.endDate === "string" &&
    typeof draft.timePreference === "string" &&
    typeof draft.careNotes === "string" &&
    typeof draft.introPreferred === "boolean"
  );
}

function parseStoredDrafts(raw: string | null): CareRequestDraft[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || !value.every(isStoredDraft)) {
    throw new Error("Saved requests are not in the expected format.");
  }
  return value;
}

export function RequestProvider({ children }: PropsWithChildren) {
  const [drafts, setDrafts] = useState<CareRequestDraft[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const draftsRef = useRef<CareRequestDraft[]>([]);
  const readyRef = useRef(false);
  const loadVersionRef = useRef(0);
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());

  const retryLoad = useCallback(async () => {
    const loadVersion = ++loadVersionRef.current;
    readyRef.current = false;
    setIsReady(false);
    setStorageError(null);
    try {
      await mutationQueueRef.current;
      const storedDrafts = parseStoredDrafts(await AsyncStorage.getItem(STORAGE_KEY));
      if (loadVersion !== loadVersionRef.current) return;
      draftsRef.current = storedDrafts;
      setDrafts(storedDrafts);
      readyRef.current = true;
      setIsReady(true);
    } catch {
      if (loadVersion !== loadVersionRef.current) return;
      setStorageError("Saved requests could not be loaded. Please try again.");
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void retryLoad();
    }, 0);
    return () => {
      clearTimeout(timer);
      loadVersionRef.current += 1;
    };
  }, [retryLoad]);

  const enqueue = useCallback(<T,>(operation: () => Promise<T>): Promise<T> => {
    const result = mutationQueueRef.current.then(operation, operation);
    mutationQueueRef.current = result.then(() => undefined, () => undefined);
    return result;
  }, []);

  const saveDraft = useCallback((input: RequestDraftInput): Promise<CareRequestDraft> => {
    if (!readyRef.current) {
      return Promise.reject(new Error("Saved requests are still loading."));
    }
    return enqueue(async () => {
      const draft: CareRequestDraft = {
        ...input,
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
        createdAt: new Date().toISOString(),
      };
      const next = [draft, ...draftsRef.current];
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      draftsRef.current = next;
      setDrafts(next);
      return draft;
    });
  }, [enqueue]);

  const deleteDraft = useCallback((id: string): Promise<void> => {
    if (!readyRef.current) {
      return Promise.reject(new Error("Saved requests are still loading."));
    }
    return enqueue(async () => {
      const next = draftsRef.current.filter((draft) => draft.id !== id);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      draftsRef.current = next;
      setDrafts(next);
    });
  }, [enqueue]);

  const value = useMemo<RequestStoreValue>(() => ({
    drafts,
    isReady,
    storageError,
    saveDraft,
    deleteDraft,
    retryLoad,
  }), [drafts, isReady, storageError, saveDraft, deleteDraft, retryLoad]);

  return <RequestStoreContext.Provider value={value}>{children}</RequestStoreContext.Provider>;
}

export function useRequestStore(): RequestStoreValue {
  const value = useContext(RequestStoreContext);
  if (!value) {
    throw new Error("useRequestStore must be used inside RequestProvider.");
  }
  return value;
}
