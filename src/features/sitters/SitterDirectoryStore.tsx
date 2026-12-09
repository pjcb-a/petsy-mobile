import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { hasCompleteSitterProfile, resolveSitterImage, useProfiles, type SitterProfile } from "@/features/profiles/ProfileStore";
import { signedProviderProfileImageUrl } from "@/features/profiles/providerProfileImageStorage";
import { useRole } from "@/features/roles/RoleStore";
import { apiRequest, publicApiRequest } from "@/lib/api";
import { isBackendConfigured } from "@/lib/backendConfig";

import { CURRENT_SITTER_ID } from "./localSitter";
import type { Sitter } from "./model";

type OrganizationProfile = { name: string; address: string; description: string;
  websiteUrl?: string; facebookUrl?: string;
  coverage?: string; photoPath?: string | null; imageUri?: string | null;
  services?: { name: string; description: string }[] };
type SavedProvider = { id: string; profile: SitterProfile | OrganizationProfile;
  catalogServices?: { name: string; petTypes: string[] }[];
  providerClassification: Sitter["providerClassification"] | null;
  verificationStatus: Sitter["verificationStatus"];
  partnershipStatus: Sitter["partnershipStatus"];
  advertisedRate?: Sitter["advertisedRate"] };
type SavedSitter = SavedProvider & { profile: SitterProfile; providerClassification: "independent" };
type SavedRating = { sitterId: string; average: number; count: number };
type DirectoryValue = {
  sitters: Sitter[];
  publicSitters: Sitter[];
  profiles: SavedSitter[];
  ratings: Record<string, { average: number; count: number }>;
  isReady: boolean;
  error: string | null;
  retryLoad: () => Promise<void>;
};

const DirectoryContext = createContext<DirectoryValue | null>(null);

function toListing(item: SavedProvider): Sitter | null {
  const { id, providerClassification, verificationStatus, partnershipStatus, advertisedRate } = item;
  const catalogServices = Array.isArray(item.catalogServices) ? item.catalogServices : [];
  const catalogNames = catalogServices.map((service) => service.name);
  const catalogPetTypes = [...new Set(catalogServices.flatMap((service) => service.petTypes))];
  const profile = item.profile;
  if (providerClassification === "organization") {
    if (!profile || typeof profile.name !== "string" || typeof profile.description !== "string" ||
      typeof profile.address !== "string") return null;
    const organization = profile as OrganizationProfile;
    const services = Array.isArray(organization.services)
      ? organization.services.filter((service) => typeof service.name === "string" && typeof service.description === "string") : [];
    const full = hasCompleteSitterProfile(organization as SitterProfile, "organization")
      ? (organization as SitterProfile).listing : null;
    return { id, providerClassification, verificationStatus, partnershipStatus, advertisedRate,
      websiteUrl: organization.websiteUrl, facebookUrl: organization.facebookUrl,
      name: organization.name, imageUri: organization.imageUri,
      initials: organization.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join(""),
      area: organization.address, city: "", experience: organization.description,
      coverage: organization.coverage, careTypes: catalogNames.length ? catalogNames :
        (full?.services ?? services).map((service) => service.name),
      petTypes: catalogPetTypes.length ? catalogPetTypes : full?.petTypes,
      services: full?.services ?? services,
      ...(full ? { bookingDetails: {
        experienceYears: full.experienceYears, experienceYearsPlus: full.experienceYearsPlus,
        careApproach: full.careApproach, maxPets: full.maxPets, maxPetsPlus: full.maxPetsPlus,
        longStayNights: full.longStayNights, introAvailable: full.introAvailable, addOns: full.addOns,
        petTypes: full.petTypes, services: full.services,
      } } : {}) };
  }
  if (providerClassification !== "independent" || !hasCompleteSitterProfile(profile as SitterProfile)) return null;
  const independent = profile as SitterProfile;
  const listing = independent.listing!;
  return {
    id,
    websiteUrl: independent.websiteUrl, facebookUrl: independent.facebookUrl,
    providerClassification, verificationStatus, partnershipStatus, advertisedRate,
    name: independent.name,
    imageUri: independent.imageUri,
    initials: independent.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join(""),
    area: independent.address,
    coverage: independent.coverage,
    city: "",
    experience: independent.description,
    careTypes: catalogNames.length ? catalogNames : listing.services.map((service) => service.name),
    petTypes: catalogPetTypes.length ? catalogPetTypes : listing.petTypes,
    experienceYears: listing.experienceYears,
    experienceYearsPlus: listing.experienceYearsPlus,
    careApproach: listing.careApproach,
    maxPets: listing.maxPets,
    maxPetsPlus: listing.maxPetsPlus,
    longStayNights: listing.longStayNights,
    introAvailable: listing.introAvailable,
    addOns: listing.addOns,
    services: listing.services,
  };
}

export function SitterDirectoryProvider({ children }: PropsWithChildren) {
  const { accountId, providerOperational, providerClassification } = useRole();
  const { sitter } = useProfiles();
  const [remote, setRemote] = useState<SavedProvider[]>([]);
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
        read<{ sitters: SavedProvider[] }>("/v1/sitters"),
        read<{ ratings: SavedRating[] }>("/v1/sitter-ratings"),
      ]);
      const resolved = await Promise.all(result.sitters.map(async (item) => ({ ...item,
        profile: item.providerClassification === "organization"
          ? { ...item.profile, imageUri: item.profile.photoPath
            ? await signedProviderProfileImageUrl(item.profile.photoPath).catch(() => null) : null }
          : await resolveSitterImage(item.profile as SitterProfile) ?? item.profile })));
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
    const ownServerId = accountId ? `sitter-${accountId}` : null;
    const ownMetadata = remote.find((item) => item.id === ownServerId);
    const own = providerOperational && (providerClassification === "independent" || providerClassification === "organization") &&
      sitter && hasCompleteSitterProfile(sitter, providerClassification)
      ? toListing({ id: CURRENT_SITTER_ID, profile: sitter, providerClassification,
        verificationStatus: ownMetadata?.verificationStatus, partnershipStatus: ownMetadata?.partnershipStatus }) : null;
    if (!accountId) return remote.map(toListing).filter((item): item is Sitter => item !== null);
    const listings = remote.map((item) => item.id === ownServerId
      ? own ?? toListing({ ...item, id: CURRENT_SITTER_ID }) : toListing(item))
      .filter((item): item is Sitter => item !== null);
    if (own && !remote.some((item) => item.id === ownServerId)) listings.unshift(own);
    return listings;
  }, [remote, sitter, accountId, providerOperational, providerClassification]);
  const publicSitters = useMemo(() => isBackendConfigured
    ? remote.map(toListing).filter((item): item is Sitter => item !== null)
    : sitters, [remote, sitters]);
  const profiles = useMemo(() => remote.filter((item): item is SavedSitter =>
    item.providerClassification === "independent" && hasCompleteSitterProfile(item.profile as SitterProfile)), [remote]);
  const value = useMemo(() => ({ sitters, publicSitters, profiles, ratings, isReady, error, retryLoad }),
    [sitters, publicSitters, profiles, ratings, isReady, error, retryLoad]);
  return <DirectoryContext.Provider value={value}>{children}</DirectoryContext.Provider>;
}

export function useSitterDirectory() {
  const value = useContext(DirectoryContext);
  if (!value) throw new Error("useSitterDirectory must be used inside SitterDirectoryProvider.");
  return value;
}
