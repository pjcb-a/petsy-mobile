import {
  isValidTimeRange,
  isValidTimeSlot,
  type TimeRange,
} from "@/features/availability/timeSlots";
import {
  isBusinessProfile,
  type BusinessProfile,
  type BusinessProfileInput,
} from "@/features/businesses/model";
import { useRole } from "@/features/roles/RoleStore";
import type { CareService } from "@/features/sitters/model";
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

import {
  ageRangeFromBirthday,
  isPetAgeRange,
  type PetAgeRange,
} from "./petAge";
import { isValidEmail } from "./email";
import {
  breedOptionsFor,
  isPetGender,
  isPetType,
  type PetGender,
  type PetType,
} from "./petOptions";

export const PROFILE_STORAGE_KEY = "@petsy/profiles/v1";

export type Schedule = {
  mode: "none" | "custom" | "weekly";
  dates: string[];
  weekdays: number[];
  weeklyTimeSlots?: Record<string, string[]>;
  weeklyRanges?: Record<string, TimeRange>;
  dateRanges?: Record<string, TimeRange>;
};
export type PetProfile = {
  name: string;
  petType?: PetType;
  gender?: PetGender;
  birthday: string;
  ageRange?: PetAgeRange | null;
  previousAge?: string;
  breed: string;
  temperament: string;
  details: string;
  careNeeds: string;
  imageUri: string | null;
};
export type OwnerProfile = {
  name: string;
  email: string;
  address: string;
  petCount: number;
  pets: PetProfile[];
};
export type SitterListing = {
  petTypes: string[];
  experienceYears: number;
  experienceYearsPlus?: boolean;
  careApproach: string;
  maxPets: number;
  maxPetsPlus?: boolean;
  longStayNights: number;
  introAvailable: boolean;
  services: CareService[];
};
export type SitterProfile = {
  name: string;
  address: string;
  description: string;
  schedule: Schedule;
  listing: SitterListing | null;
};
type Profiles = {
  owner: OwnerProfile | null;
  sitter: SitterProfile | null;
  business: BusinessProfile | null;
};
type ProfileValue = Profiles & {
  isReady: boolean;
  error: string | null;
  saveOwner: (profile: OwnerProfile) => Promise<void>;
  saveSitter: (profile: SitterProfile) => Promise<void>;
  saveBusiness: (profile: BusinessProfileInput) => Promise<void>;
  retryLoad: () => Promise<boolean>;
};

const empty: Profiles = { owner: null, sitter: null, business: null };
const ProfileContext = createContext<ProfileValue | null>(null);

function isSchedule(value: unknown): value is Schedule {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    ["none", "custom", "weekly"].includes(String(item.mode)) &&
    Array.isArray(item.dates) &&
    item.dates.every(
      (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date),
    ) &&
    Array.isArray(item.weekdays) &&
    item.weekdays.every(
      (day) => Number.isInteger(day) && day >= 0 && day <= 6,
    ) &&
    (item.weeklyTimeSlots === undefined ||
      (!!item.weeklyTimeSlots &&
        typeof item.weeklyTimeSlots === "object" &&
        !Array.isArray(item.weeklyTimeSlots) &&
        Object.entries(item.weeklyTimeSlots).every(
          ([day, slots]) =>
            /^[0-6]$/.test(day) &&
            Array.isArray(slots) &&
            slots.length <= 48 &&
            slots.every(
              (slot) => typeof slot === "string" && isValidTimeSlot(slot),
            ),
        ))) &&
    (item.weeklyRanges === undefined ||
      (!!item.weeklyRanges &&
        typeof item.weeklyRanges === "object" &&
        !Array.isArray(item.weeklyRanges) &&
        Object.entries(item.weeklyRanges).every(
          ([day, range]) => /^[0-6]$/.test(day) && isValidTimeRange(range),
        ))) &&
    (item.dateRanges === undefined ||
      (!!item.dateRanges &&
        typeof item.dateRanges === "object" &&
        !Array.isArray(item.dateRanges) &&
        Object.entries(item.dateRanges).every(
          ([date, range]) =>
            /^\d{4}-\d{2}-\d{2}$/.test(date) && isValidTimeRange(range),
        )))
  );
}

function isPetProfile(value: unknown): value is PetProfile {
  if (!value || typeof value !== "object") return false;
  const pet = value as Record<string, unknown>;
  return (
    typeof pet.name === "string" &&
    (pet.petType === undefined || isPetType(pet.petType)) &&
    (pet.gender === undefined || isPetGender(pet.gender)) &&
    (pet.birthday === undefined || typeof pet.birthday === "string") &&
    (pet.age === undefined || typeof pet.age === "string") &&
    (pet.ageRange === undefined ||
      pet.ageRange === null ||
      isPetAgeRange(pet.ageRange)) &&
    (pet.previousAge === undefined || typeof pet.previousAge === "string") &&
    typeof pet.breed === "string" &&
    typeof pet.temperament === "string" &&
    typeof pet.details === "string" &&
    typeof pet.careNeeds === "string" &&
    (pet.imageUri === null || typeof pet.imageUri === "string")
  );
}

export function hasCompletePetProfile(
  pet: Pick<
    PetProfile,
    "name" | "petType" | "gender" | "breed" | "temperament"
  >,
): boolean {
  return (
    pet.name.trim().length >= 2 &&
    pet.temperament.trim().length > 0 &&
    (!pet.petType || !!pet.gender) &&
    ((!!pet.petType && breedOptionsFor(pet.petType).length === 0) ||
      pet.breed.trim().length > 0)
  );
}

export function hasCompleteOwnerProfile(profile: OwnerProfile | null): boolean {
  return (
    !!profile &&
    profile.name.trim().length >= 2 &&
    profile.name.trim().length <= 80 &&
    isValidEmail(profile.email) &&
    profile.address.trim().length >= 5 &&
    profile.address.trim().length <= 200 &&
    profile.petCount >= 0 &&
    profile.petCount <= 20 &&
    profile.pets.length === profile.petCount &&
    profile.pets.every(hasCompletePetProfile)
  );
}

const serviceUnits: Record<string, CareService["unit"]> = {
  "Drop-in visits": "visit",
  "Dog walking": "walk",
  "Overnight care": "night",
};

export function isSitterListing(value: unknown): value is SitterListing {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (
    !Array.isArray(item.petTypes) ||
    item.petTypes.length < 1 ||
    !item.petTypes.every(
      (pet) => pet === "Dogs" || pet === "Cats" || pet === "Other animals",
    )
  )
    return false;
  if (
    !Number.isInteger(item.experienceYears) ||
    Number(item.experienceYears) < 0 ||
    Number(item.experienceYears) > 50 ||
    (item.experienceYearsPlus !== undefined &&
      typeof item.experienceYearsPlus !== "boolean") ||
    (item.experienceYearsPlus === true && item.experienceYears !== 5)
  )
    return false;
  if (typeof item.careApproach !== "string" || item.careApproach.length > 500)
    return false;
  if (
    !Number.isInteger(item.maxPets) ||
    Number(item.maxPets) < 1 ||
    Number(item.maxPets) > 20 ||
    (item.maxPetsPlus !== undefined && typeof item.maxPetsPlus !== "boolean") ||
    (item.maxPetsPlus === true && item.maxPets !== 5)
  )
    return false;
  if (
    !Number.isInteger(item.longStayNights) ||
    Number(item.longStayNights) < 0 ||
    Number(item.longStayNights) > 60
  )
    return false;
  if (
    typeof item.introAvailable !== "boolean" ||
    !Array.isArray(item.services) ||
    item.services.length < 1 ||
    item.services.length > 3
  )
    return false;
  const names = new Set<string>();
  for (const service of item.services) {
    if (!service || typeof service !== "object") return false;
    const entry = service as Record<string, unknown>;
    if (
      typeof entry.name !== "string" ||
      !serviceUnits[entry.name] ||
      names.has(entry.name)
    )
      return false;
    if (
      entry.unit !== serviceUnits[entry.name] ||
      typeof entry.description !== "string" ||
      entry.description.trim().length < 5 ||
      entry.description.length > 120
    )
      return false;
    if (
      !Number.isInteger(entry.price) ||
      Number(entry.price) < 1 ||
      Number(entry.price) > 100000
    )
      return false;
    names.add(entry.name);
  }
  if (names.has("Overnight care") !== Number(item.longStayNights) > 0)
    return false;
  return true;
}

export function hasCompleteSitterProfile(
  profile: SitterProfile | null,
): boolean {
  if (
    !profile ||
    !isSitterListing(profile.listing) ||
    !isSchedule(profile.schedule)
  )
    return false;
  const { name, address, description, schedule } = profile;
  if (
    name.trim().length < 2 ||
    name.trim().length > 80 ||
    address.trim().length < 5 ||
    address.trim().length > 200 ||
    description.trim().length < 20 ||
    description.trim().length > 1000
  )
    return false;
  if (schedule.mode === "custom")
    return (
      schedule.dates.length > 0 &&
      schedule.dates.every((date) => !!schedule.dateRanges?.[date])
    );
  if (schedule.mode === "weekly")
    return (
      schedule.weekdays.length > 0 &&
      schedule.weekdays.every(
        (day) =>
          !!schedule.weeklyRanges?.[String(day)] ||
          !!schedule.weeklyTimeSlots?.[String(day)]?.length,
      )
    );
  return false;
}

function parseProfiles(raw: string | null): Profiles {
  if (raw === null) return empty;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object")
    throw new Error("Invalid profiles");
  const value = parsed as Record<string, unknown>;
  const owner = value.owner as Record<string, unknown> | null;
  const sitter = value.sitter as SitterProfile | null;
  const business = value.business ?? null;
  if (
    owner !== null &&
    (!owner ||
      typeof owner.name !== "string" ||
      typeof owner.address !== "string" ||
      !Number.isInteger(owner.petCount) ||
      Number(owner.petCount) < 0 ||
      Number(owner.petCount) > 20 ||
      (Array.isArray(owner.pets)
        ? owner.pets.length !== owner.petCount ||
          !owner.pets.every(isPetProfile)
        : typeof owner.petDetails !== "string" ||
          typeof owner.careNeeds !== "string"))
  )
    throw new Error("Invalid owner profile");
  if (
    sitter !== null &&
    (!sitter ||
      typeof sitter.name !== "string" ||
      typeof sitter.address !== "string" ||
      typeof sitter.description !== "string" ||
      !isSchedule(sitter.schedule) ||
      (sitter.listing != null && !isSitterListing(sitter.listing)))
  )
    throw new Error("Invalid sitter profile");
  if (business !== null && !isBusinessProfile(business))
    throw new Error("Invalid business profile");
  return {
    owner: owner
      ? {
          name: owner.name as string,
          email: typeof owner.email === "string" ? owner.email : "",
          address: owner.address as string,
          petCount: owner.petCount as number,
          pets: Array.isArray(owner.pets)
            ? (owner.pets as Record<string, unknown>[]).map((pet) => ({
                name: pet.name as string,
                petType: isPetType(pet.petType) ? pet.petType : undefined,
                gender: isPetGender(pet.gender) ? pet.gender : undefined,
                birthday: typeof pet.birthday === "string" ? pet.birthday : "",
                ageRange: isPetAgeRange(pet.ageRange)
                  ? pet.ageRange
                  : pet.ageRange === null
                    ? null
                    : ageRangeFromBirthday(
                        typeof pet.birthday === "string" ? pet.birthday : "",
                      ),
                previousAge:
                  typeof pet.previousAge === "string"
                    ? pet.previousAge
                    : typeof pet.age === "string"
                      ? pet.age
                      : undefined,
                breed: pet.breed as string,
                temperament: pet.temperament as string,
                details: pet.details as string,
                careNeeds: pet.careNeeds as string,
                imageUri: pet.imageUri as string | null,
              }))
            : Array.from({ length: owner.petCount as number }, (_, index) => ({
                name: "",
                petType: undefined,
                gender: undefined,
                birthday: "",
                ageRange: null,
                breed: "",
                temperament: "",
                details: index === 0 ? (owner.petDetails as string) : "",
                careNeeds: index === 0 ? (owner.careNeeds as string) : "",
                imageUri: null,
              })),
        }
      : null,
    sitter: sitter ? { ...sitter, listing: sitter.listing ?? null } : null,
    business: business as BusinessProfile | null,
  };
}

// Fingerprints of the previous prefilled form values. Keep the old records out
// of the app while clearing only profiles whose full saved content still matches.
const LEGACY_PREFILL_SIGNATURES = {
  owner: "872:ae673f47:cfdbb8c1",
  sitter: "1097:9298f507:f84d4c9f",
  business: "726:655d63cc:304e64d4",
} as const;

function profileSignature(value: unknown): string {
  const serialized = JSON.stringify(value, (_key, item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    const record = item as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, record[key]]),
    );
  });
  let first = 2166136261;
  let second = 5381;
  for (let index = 0; index < serialized.length; index++) {
    const code = serialized.charCodeAt(index);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second, 33) ^ code;
  }
  return `${serialized.length}:${(first >>> 0).toString(16)}:${(second >>> 0).toString(16)}`;
}

function removeLegacyPrefills(profiles: Profiles): Profiles {
  const owner =
    profiles.owner &&
    profileSignature(profiles.owner) === LEGACY_PREFILL_SIGNATURES.owner
      ? null
      : profiles.owner;
  const sitter =
    profiles.sitter &&
    profileSignature(profiles.sitter) === LEGACY_PREFILL_SIGNATURES.sitter
      ? null
      : profiles.sitter;
  const business = profiles.business;
  const businessInput = business && {
    name: business.name,
    description: business.description,
    address: business.address,
    imageUris: business.imageUris,
    services: business.services,
  };
  const cleanedBusiness =
    businessInput &&
    profileSignature(businessInput) === LEGACY_PREFILL_SIGNATURES.business
      ? null
      : business;
  if (
    owner === profiles.owner &&
    sitter === profiles.sitter &&
    cleanedBusiness === business
  )
    return profiles;
  return { owner, sitter, business: cleanedBusiness };
}

export function ProfileProvider({ children }: PropsWithChildren) {
  const { role, accountId } = useRole();
  const [profiles, setProfiles] = useState<Profiles>(empty);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const retryLoad = useCallback(async () => {
    setIsReady(false);
    setError(null);
    try {
      const loaded = parseProfiles(await AsyncStorage.getItem(PROFILE_STORAGE_KEY));
      const cleaned = removeLegacyPrefills(loaded);
      if (cleaned !== loaded)
        await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(cleaned));
      setProfiles(cleaned);
      setIsReady(true);
      return true;
    } catch {
      setError("Your profiles could not be loaded. Please try again.");
      return false;
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void retryLoad();
    }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad]);

  const save = useCallback(
    async (next: Profiles) => {
      if (!isReady) throw new Error("Profiles are still loading.");
      setError(null);
      try {
        await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
        setProfiles(next);
      } catch {
        setError("Your profile could not be saved. Please try again.");
        throw new Error("Could not save profile");
      }
    },
    [isReady],
  );

  const saveOwner = useCallback(
    (owner: OwnerProfile) => save({ ...profiles, owner }),
    [profiles, save],
  );
  const saveSitter = useCallback(
    (sitter: SitterProfile) => save({ ...profiles, sitter }),
    [profiles, save],
  );
  const saveBusiness = useCallback(
    (input: BusinessProfileInput) => {
      if (
        role !== "pet-business" ||
        !accountId ||
        (profiles.business && profiles.business.ownerAccountId !== accountId)
      ) {
        return Promise.reject(
          new Error("Only this business's owner can edit it."),
        );
      }
      const business: BusinessProfile = {
        ...input,
        id: profiles.business?.id ?? `business-${accountId}`,
        ownerAccountId: accountId,
      };
      if (!isBusinessProfile(business))
        return Promise.reject(new Error("Complete the business profile."));
      return save({ ...profiles, business });
    },
    [role, accountId, profiles, save],
  );
  const value = useMemo(
    () => ({
      ...profiles,
      isReady,
      error,
      saveOwner,
      saveSitter,
      saveBusiness,
      retryLoad,
    }),
    [profiles, isReady, error, saveOwner, saveSitter, saveBusiness, retryLoad],
  );
  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

export function useProfiles() {
  const value = useContext(ProfileContext);
  if (!value)
    throw new Error("useProfiles must be used inside ProfileProvider.");
  return value;
}
