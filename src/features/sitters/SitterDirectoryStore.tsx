import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { hasCompleteSitterProfile, resolveSitterImage, useProfiles, type SitterProfile } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { apiRequest, publicApiRequest } from "@/lib/api";
import { isBackendConfigured } from "@/lib/backendConfig";

import { CURRENT_SITTER_ID } from "./localSitter";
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
    imageUri: profile.imageUri,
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
  const { accountId, providerOperational } = useRole();
  const { sitter } = useProfiles();
  const [remote, setRemote] = useState<SavedSitter[]>([]);
  const [ratings, setRatings] = useState<Record<string, { average: number; count: number }>>({});
  const [isReady, setIsReady] = useState(!isBackendConfigured);
  const [error, setError] = useState<string | null>(null);

  const retryLoad = useCallback(async () => {
    setIsReady(false);
    setError(null);
    if (!isBackendConfigured) {
      setRemote([]);
      setRatings({});
      setError("Petsy is not connected to its API. Check the frontend configuration.");
      setIsReady(true);
      return;
    }
    try {
      const read = accountId ? apiRequest : publicApiRequest;
      const [result, ratingResult] = await Promise.all([
        read<{ sitters: SavedSitter[] }>("/v1/sitters"),
        read<{ ratings: SavedRating[] }>("/v1/sitter-ratings"),
      ]);
      const resolved = await Promise.all(result.sitters.map(async (item) => ({ ...item, profile: await resolveSitterImage(item.profile) ?? item.profile })));
      setRemote(resolved);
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
    const own = providerOperational && sitter && hasCompleteSitterProfile(sitter) ? toListing(sitter, CURRENT_SITTER_ID) : null;
    if (!accountId) return remote.map((item) => toListing(item.profile, item.id));
    const ownServerId = accountId ? `sitter-${accountId}` : null;
    const listings = remote.map((item) => item.id === ownServerId && own
      ? own : toListing(item.profile, item.id));
    if (own && !remote.some((item) => item.id === ownServerId)) listings.unshift(own);
    return listings;
  }, [remote, sitter, accountId, providerOperational]);
  const value = useMemo(() => ({ sitters, profiles: remote, ratings, isReady, error, retryLoad }), [sitters, remote, ratings, isReady, error, retryLoad]);
  return <DirectoryContext.Provider value={value}>{children}</DirectoryContext.Provider>;
}

export function useSitterDirectory() {
  const value = useContext(DirectoryContext);
  if (!value) throw new Error("useSitterDirectory must be used inside SitterDirectoryProvider.");
  return value;
}
