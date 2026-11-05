import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { hasCompleteSitterProfile, useProfiles, type SitterProfile } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { apiRequest } from "@/lib/api";
import { isBackendConfigured } from "@/lib/backendConfig";

import { CURRENT_SITTER_ID } from "./localSitter";
import { demoSitters } from "./demoSitters";
import type { Sitter } from "./model";

type SavedSitter = { id: string; profile: SitterProfile };
type SavedRating = { sitterId: string; average: number; count: number };
type DirectoryValue = {
  sitters: Sitter[];
  profiles: SavedSitter[];
  ratings: Record<string, { average: number; count: number }>;
  isReady: boolean;
  error: string | null;
  retryLoad: () => Promise<void>;
};

const DirectoryContext = createContext<DirectoryValue | null>(null);

function toListing(profile: SitterProfile, id: string): Sitter {
  const listing = profile.listing!;
  return {
    id,
    name: profile.name,
    initials: profile.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join(""),
    area: profile.address,
    city: "",
    experience: profile.description,
    careTypes: listing.services.map((service) => service.name),
    petTypes: listing.petTypes,
    experienceYears: listing.experienceYears,
    experienceYearsPlus: listing.experienceYearsPlus,
    careApproach: listing.careApproach,
    maxPets: listing.maxPets,
    maxPetsPlus: listing.maxPetsPlus,
    longStayNights: listing.longStayNights,
    introAvailable: listing.introAvailable,
    services: listing.services,
  };
}

export function SitterDirectoryProvider({ children }: PropsWithChildren) {
  const { accountId } = useRole();
  const { sitter } = useProfiles();
  const [remote, setRemote] = useState<SavedSitter[]>([]);
  const [ratings, setRatings] = useState<Record<string, { average: number; count: number }>>({});
  const [isReady, setIsReady] = useState(!isBackendConfigured);
  const [error, setError] = useState<string | null>(null);

  const retryLoad = useCallback(async () => {
    if (!isBackendConfigured || !accountId) return;
    setIsReady(false);
    setError(null);
    try {
      const [result, ratingResult] = await Promise.all([
        apiRequest<{ sitters: SavedSitter[] }>("/v1/sitters"),
        apiRequest<{ ratings: SavedRating[] }>("/v1/sitter-ratings"),
      ]);
      setRemote(result.sitters);
      setRatings(Object.fromEntries(ratingResult.ratings.map((rating) => [
        rating.sitterId === `sitter-${accountId}` ? CURRENT_SITTER_ID : rating.sitterId,
        { average: rating.average, count: rating.count },
      ])));
      setIsReady(true);
    } catch {
      setError("Sitter listings could not be loaded. Please try again.");
      setIsReady(true);
    }
  }, [accountId]);

  useEffect(() => {
    const timer = setTimeout(() => { void retryLoad(); }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad, sitter]);

  const sitters = useMemo(() => {
    const own = sitter && hasCompleteSitterProfile(sitter) ? toListing(sitter, CURRENT_SITTER_ID) : null;
    if (!accountId) return demoSitters;
    if (!isBackendConfigured) return own ? [own, ...demoSitters] : demoSitters;
    const ownServerId = accountId ? `sitter-${accountId}` : null;
    const listings = remote.map((item) => item.id === ownServerId && own
      ? own : toListing(item.profile, item.id));
    if (own && !remote.some((item) => item.id === ownServerId)) listings.unshift(own);
    return listings;
  }, [remote, sitter, accountId]);
  const value = useMemo(() => ({ sitters, profiles: accountId ? remote : [], ratings: accountId ? ratings : {}, isReady: !accountId || isReady, error: accountId ? error : null, retryLoad }), [sitters, remote, ratings, isReady, error, retryLoad, accountId]);
  return <DirectoryContext.Provider value={value}>{children}</DirectoryContext.Provider>;
}

export function useSitterDirectory() {
  const value = useContext(DirectoryContext);
  if (!value) throw new Error("useSitterDirectory must be used inside SitterDirectoryProvider.");
  return value;
}
