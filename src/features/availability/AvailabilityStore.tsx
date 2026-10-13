import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { PropsWithChildren } from "react";

import { useProfiles, type Schedule } from "@/features/profiles/ProfileStore";
import { CURRENT_SITTER_ID } from "@/features/sitters/sampleSitters";

import { isValidIsoDate, todayIso } from "./dates";

const KEY = "@petsy/availability-overrides/v2";
const OLD_KEY = "@petsy/unavailable-dates/v1";
const TIME_KEY = "@petsy/availability-times/v1";
type Overrides = Record<string, Record<string, boolean>>;
type Times = Record<string, Record<string, string[]>>;

export function isValidTimeSlot(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

type AvailabilityValue = {
  isReady: boolean;
  error: string | null;
  isBlocked: (sitterId: string, date: string) => boolean;
  getTimeSlots: (sitterId: string, date: string) => string[];
  toggleDate: (sitterId: string, date: string) => Promise<void>;
  setTimeSlots: (sitterId: string, date: string, slots: string[]) => Promise<void>;
  retryLoad: () => Promise<void>;
};

const AvailabilityContext = createContext<AvailabilityValue | null>(null);

function scheduledBlocked(schedule: Schedule | undefined, date: string): boolean {
  if (!schedule || schedule.mode === "none") return false;
  if (schedule.mode === "custom") return !schedule.dates.includes(date);
  const [year, month, day] = date.split("-").map(Number);
  return !schedule.weekdays.includes(new Date(year, month - 1, day, 12).getDay());
}

function parseOverrides(raw: string): Overrides {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid availability");
  for (const dates of Object.values(parsed)) {
    if (!dates || typeof dates !== "object" || Array.isArray(dates)) throw new Error("Invalid dates");
    for (const [date, blocked] of Object.entries(dates)) if (!isValidIsoDate(date) || typeof blocked !== "boolean") throw new Error("Invalid override");
  }
  return parsed as Overrides;
}

function parseTimes(raw: string | null): Times {
  if (raw === null) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid available times");
  for (const dates of Object.values(parsed)) {
    if (!dates || typeof dates !== "object" || Array.isArray(dates)) throw new Error("Invalid available times");
    for (const [date, slots] of Object.entries(dates)) {
      if (!isValidIsoDate(date) || !Array.isArray(slots) || !slots.every((slot) => typeof slot === "string" && isValidTimeSlot(slot))) throw new Error("Invalid available time slot");
    }
  }
  return parsed as Times;
}

function migrateOld(raw: string | null): Overrides {
  if (raw === null) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid old availability");
  const next: Overrides = {};
  for (const [sitterId, dates] of Object.entries(parsed)) {
    if (!Array.isArray(dates) || !dates.every((date) => typeof date === "string" && isValidIsoDate(date))) throw new Error("Invalid old dates");
    next[sitterId] = Object.fromEntries(dates.map((date) => [date, true]));
  }
  return next;
}

export function AvailabilityProvider({ children }: PropsWithChildren) {
  const { sitter } = useProfiles();
  const [overrides, setOverrides] = useState<Overrides>({});
  const [times, setTimes] = useState<Times>({});
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const overridesRef = useRef<Overrides>({});
  const timesRef = useRef<Times>({});
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  const retryLoad = useCallback(async () => {
    setError(null); setIsReady(false);
    try {
      await queueRef.current;
      const raw = await AsyncStorage.getItem(KEY);
      const loaded = raw === null ? migrateOld(await AsyncStorage.getItem(OLD_KEY)) : parseOverrides(raw);
      const loadedTimes = parseTimes(await AsyncStorage.getItem(TIME_KEY));
      if (raw === null) await AsyncStorage.setItem(KEY, JSON.stringify(loaded));
      overridesRef.current = loaded; setOverrides(loaded);
      timesRef.current = loadedTimes; setTimes(loadedTimes);
      setIsReady(true);
    } catch { setError("Availability could not be loaded. Please try again."); }
  }, []);

  useEffect(() => { const timer = setTimeout(() => { void retryLoad(); }, 0); return () => clearTimeout(timer); }, [retryLoad]);

  const baseBlocked = useCallback((sitterId: string, date: string) => sitterId === CURRENT_SITTER_ID && scheduledBlocked(sitter?.schedule, date), [sitter]);
  const isBlocked = useCallback((sitterId: string, date: string) => overrides[sitterId]?.[date] ?? baseBlocked(sitterId, date), [overrides, baseBlocked]);
  const getTimeSlots = useCallback((sitterId: string, date: string) => isBlocked(sitterId, date) ? [] : times[sitterId]?.[date] ?? [], [isBlocked, times]);

  const toggleDate = useCallback((sitterId: string, date: string): Promise<void> => {
    if (!isReady) return Promise.reject(new Error("Availability is still loading."));
    if (!isValidIsoDate(date) || date < todayIso()) return Promise.reject(new Error("Choose a current or future date."));
    const operation = queueRef.current.then(async () => {
      const current = overridesRef.current[sitterId]?.[date] ?? baseBlocked(sitterId, date);
      const newValue = !current;
      const sitterOverrides = { ...(overridesRef.current[sitterId] ?? {}) };
      if (newValue === baseBlocked(sitterId, date)) delete sitterOverrides[date];
      else sitterOverrides[date] = newValue;
      const next = { ...overridesRef.current, [sitterId]: sitterOverrides };
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
      overridesRef.current = next; setOverrides(next);
    });
    queueRef.current = operation.then(() => undefined, () => undefined);
    return operation.catch(() => { setError("Availability could not be saved. Please try again."); throw new Error("Could not save availability"); });
  }, [isReady, baseBlocked]);

  const setTimeSlots = useCallback((sitterId: string, date: string, slots: string[]): Promise<void> => {
    if (!isReady) return Promise.reject(new Error("Availability is still loading."));
    if (!isValidIsoDate(date) || date < todayIso() || slots.length > 48 || slots.some((slot) => !isValidTimeSlot(slot))) return Promise.reject(new Error("Enter valid future dates and times."));
    const operation = queueRef.current.then(async () => {
      const sitterTimes = { ...(timesRef.current[sitterId] ?? {}) };
      const unique = [...new Set(slots)].sort();
      if (unique.length === 0) delete sitterTimes[date];
      else sitterTimes[date] = unique;
      const next = { ...timesRef.current, [sitterId]: sitterTimes };
      await AsyncStorage.setItem(TIME_KEY, JSON.stringify(next));
      timesRef.current = next; setTimes(next);
    });
    queueRef.current = operation.then(() => undefined, () => undefined);
    return operation.catch(() => { setError("Available times could not be saved. Please try again."); throw new Error("Could not save available times"); });
  }, [isReady]);

  const value = useMemo(() => ({ isReady, error, isBlocked, getTimeSlots, toggleDate, setTimeSlots, retryLoad }), [isReady, error, isBlocked, getTimeSlots, toggleDate, setTimeSlots, retryLoad]);
  return <AvailabilityContext.Provider value={value}>{children}</AvailabilityContext.Provider>;
}

export function useAvailability() {
  const value = useContext(AvailabilityContext);
  if (!value) throw new Error("useAvailability must be used inside AvailabilityProvider.");
  return value;
}
