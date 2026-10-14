import { useMemo } from "react";

import {
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";

import type { Sitter } from "./model";
import { CURRENT_SITTER_ID, sampleSitters } from "./sampleSitters";

export function useSitters(): Sitter[] {
  const { sitter: profile } = useProfiles();
  return useMemo(
    () =>
      sampleSitters.map((item) => {
        if (item.id !== CURRENT_SITTER_ID || !hasCompleteSitterProfile(profile))
          return item;
        const listing = profile!.listing!;
        return {
          ...item,
          name: profile!.name,
          initials: profile!.name
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join(""),
          area: profile!.address,
          city: "",
          experience: profile!.description,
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
      }),
    [profile],
  );
}

export function sitterLocation(sitter: Sitter): string {
  return [sitter.area, sitter.city].filter(Boolean).join(", ");
}
