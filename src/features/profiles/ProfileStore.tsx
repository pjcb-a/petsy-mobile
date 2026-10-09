import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { PropsWithChildren } from "react";
import type { CareService } from "@/features/sitters/model";

const KEY = "@petsy/profiles/v1";

export type Schedule = { mode: "none" | "custom" | "weekly"; dates: string[]; weekdays: number[] };
export type OwnerProfile = { name: string; address: string; petCount: number; petDetails: string; careNeeds: string; schedule: Schedule };
export type SitterListing = {
  petTypes: string[];
  experienceYears: number;
  careApproach: string;
  maxPets: number;
  longStayNights: number;
  introAvailable: boolean;
  services: CareService[];
};
export type SitterProfile = { name: string; address: string; description: string; schedule: Schedule; listing: SitterListing | null };
type Profiles = { owner: OwnerProfile | null; sitter: SitterProfile | null };
type ProfileValue = Profiles & {
  isReady: boolean;
  error: string | null;
  saveOwner: (profile: OwnerProfile) => Promise<void>;
  saveSitter: (profile: SitterProfile) => Promise<void>;
  retryLoad: () => Promise<void>;
};

const empty: Profiles = { owner: null, sitter: null };
const ProfileContext = createContext<ProfileValue | null>(null);

function isSchedule(value: unknown): value is Schedule {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return ["none", "custom", "weekly"].includes(String(item.mode)) && Array.isArray(item.dates)
    && item.dates.every((date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date))
    && Array.isArray(item.weekdays) && item.weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6);
}

const serviceUnits: Record<string, CareService["unit"]> = { "Drop-in visits": "visit", "Dog walking": "walk", "Overnight care": "night" };

export function isSitterListing(value: unknown): value is SitterListing {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (!Array.isArray(item.petTypes) || item.petTypes.length < 1 || !item.petTypes.every((pet) => pet === "Dogs" || pet === "Cats")) return false;
  if (!Number.isInteger(item.experienceYears) || Number(item.experienceYears) < 0 || Number(item.experienceYears) > 50) return false;
  if (typeof item.careApproach !== "string" || item.careApproach.length > 500) return false;
  if (!Number.isInteger(item.maxPets) || Number(item.maxPets) < 1 || Number(item.maxPets) > 20) return false;
  if (!Number.isInteger(item.longStayNights) || Number(item.longStayNights) < 0 || Number(item.longStayNights) > 60) return false;
  if (typeof item.introAvailable !== "boolean" || !Array.isArray(item.services) || item.services.length < 1 || item.services.length > 3) return false;
  const names = new Set<string>();
  for (const service of item.services) {
    if (!service || typeof service !== "object") return false;
    const entry = service as Record<string, unknown>;
    if (typeof entry.name !== "string" || !serviceUnits[entry.name] || names.has(entry.name)) return false;
    if (entry.unit !== serviceUnits[entry.name] || typeof entry.description !== "string" || entry.description.trim().length < 5 || entry.description.length > 120) return false;
    if (!Number.isInteger(entry.price) || Number(entry.price) < 1 || Number(entry.price) > 100000) return false;
    names.add(entry.name);
  }
  if (names.has("Overnight care") !== (Number(item.longStayNights) > 0)) return false;
  return true;
}

export function hasCompleteSitterProfile(profile: SitterProfile | null): boolean { return !!profile && isSitterListing(profile.listing); }

function parseProfiles(raw: string | null): Profiles {
  if (raw === null) return empty;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid profiles");
  const value = parsed as Record<string, unknown>;
  const owner = value.owner as OwnerProfile | null;
  const sitter = value.sitter as SitterProfile | null;
  if (owner !== null && (!owner || typeof owner.name !== "string" || typeof owner.address !== "string" || !Number.isInteger(owner.petCount)
    || typeof owner.petDetails !== "string" || typeof owner.careNeeds !== "string" || !isSchedule(owner.schedule))) throw new Error("Invalid owner profile");
  if (sitter !== null && (!sitter || typeof sitter.name !== "string" || typeof sitter.address !== "string"
    || typeof sitter.description !== "string" || !isSchedule(sitter.schedule)
    || (sitter.listing != null && !isSitterListing(sitter.listing)))) throw new Error("Invalid sitter profile");
  return { owner, sitter: sitter ? { ...sitter, listing: sitter.listing ?? null } : null };
}

export function ProfileProvider({ children }: PropsWithChildren) {
  const [profiles, setProfiles] = useState<Profiles>(empty);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const retryLoad = useCallback(async () => {
    setIsReady(false);
    setError(null);
    try { setProfiles(parseProfiles(await AsyncStorage.getItem(KEY))); setIsReady(true); }
    catch { setError("Your profiles could not be loaded. Please try again."); }
  }, []);

  useEffect(() => { const timer = setTimeout(() => { void retryLoad(); }, 0); return () => clearTimeout(timer); }, [retryLoad]);

  const save = useCallback(async (next: Profiles) => {
    if (!isReady) throw new Error("Profiles are still loading.");
    setError(null);
    try { await AsyncStorage.setItem(KEY, JSON.stringify(next)); setProfiles(next); }
    catch { setError("Your profile could not be saved. Please try again."); throw new Error("Could not save profile"); }
  }, [isReady]);

  const saveOwner = useCallback((owner: OwnerProfile) => save({ ...profiles, owner }), [profiles, save]);
  const saveSitter = useCallback((sitter: SitterProfile) => save({ ...profiles, sitter }), [profiles, save]);
  const value = useMemo(() => ({ ...profiles, isReady, error, saveOwner, saveSitter, retryLoad }), [profiles, isReady, error, saveOwner, saveSitter, retryLoad]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfiles() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error("useProfiles must be used inside ProfileProvider.");
  return value;
}
