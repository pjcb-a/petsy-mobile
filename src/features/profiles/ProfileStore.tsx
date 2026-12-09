import {
  isValidTimeRange,
  isValidTimeSlot,
  isValidTimeWindows,
  type TimeRange,
} from "@/features/availability/timeSlots";
import { hasValidWeeklySchedule } from "@/features/availability/weeklySchedule";
import {
  isBusinessProfile,
  type BusinessProfile,
  type BusinessProfileInput,
} from "@/features/businesses/model";
import { removeBusinessImages, resolveBusinessImages, uploadBusinessImage } from "@/features/businesses/businessImageStorage";
import { useRole } from "@/features/roles/RoleStore";
import { apiRequest } from "@/lib/api";
import { isBackendConfigured, isBackendRequested } from "@/lib/backendConfig";
import { PET_SIZE_LABELS, type AdditionalPricingOptions, type CareService, type SitterAddOn } from "@/features/sitters/model";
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
import { removePetPhotos, signedPetPhotoUrl, uploadPetPhoto } from "./petPhotoStorage";
import { removeProviderProfileImages, signedProviderProfileImageUrl, uploadProviderProfileImage } from "./providerProfileImageStorage";
import { isValidWeightKg, PET_SIZE_CATEGORIES, type PetSizeCategory } from "./petWeight";

export const PROFILE_STORAGE_KEY = "@petsy/profiles/v1";

export type Schedule = {
  mode: "none" | "custom" | "weekly";
  dates: string[];
  weekdays: number[];
  weeklyTimeSlots?: Record<string, string[]>;
  weeklyRanges?: Record<string, TimeRange>;
  weeklyWindows?: Record<string, TimeRange[]>;
  dateRanges?: Record<string, TimeRange>;
};
export type PetProfile = {
  name: string;
  petType?: PetType;
  weightKg?: number | null;
  sizeCategory?: PetSizeCategory | null;
  weightUpdatedAt?: string | null;
  gender?: PetGender;
  birthday: string;
  ageRange?: PetAgeRange | null;
  previousAge?: string;
  breed: string;
  temperament: string;
  details: string;
  careNeeds: string;
  imageUri: string | null;
  photoPath?: string | null;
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
  addOns?: SitterAddOn[];
  services: CareService[];
};
export type SitterProfile = {
  name: string;
  address: string;
  description: string;
  contactEmail?: string;
  contactPhone?: string;
  coverage?: string;
  websiteUrl?: string;
  facebookUrl?: string;
  paymentInfo?: SitterPaymentInfo;
  imageUri?: string | null;
  photoPath?: string | null;
  schedule: Schedule;
  listing: SitterListing | null;
};
export type SitterPaymentInfo = {
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  gcashNumber: string;
  gcashAccountName: string;
  depositInstruction: string;
  finalBalanceInstruction: string;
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
const ownerPhotoKey = (accountId: string) => `@petsy/owner-pet-photos/v1/${accountId}`;
const petPhotoCleanupKey = (accountId: string) => `@petsy/pet-photo-cleanup/v1/${accountId}`;
const businessPhotoKey = (accountId: string) => `@petsy/business-photos/v1/${accountId}`;
const businessImageCleanupKey = (accountId: string) => `@petsy/business-image-cleanup/v1/${accountId}`;
const profileImageCleanupKey = (accountId: string) => `@petsy/provider-profile-image-cleanup/v1/${accountId}`;

async function queueProviderProfileImageCleanup(accountId: string, paths: string[]) {
  if (!paths.length) return;
  const key = profileImageCleanupKey(accountId);
  const raw = await AsyncStorage.getItem(key);
  const queued: unknown = raw ? JSON.parse(raw) : [];
  const existing = Array.isArray(queued) ? queued.filter((path): path is string =>
    typeof path === "string" && (path.startsWith(`sitter/${accountId}/`) || path.startsWith(`business/${accountId}/`))) : [];
  await AsyncStorage.setItem(key, JSON.stringify([...new Set([...existing, ...paths])]));
}

async function flushProviderProfileImageCleanup(accountId: string) {
  const key = profileImageCleanupKey(accountId);
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return;
  const queued: unknown = JSON.parse(raw);
  if (!Array.isArray(queued)) return;
  const paths = queued.filter((path): path is string =>
    typeof path === "string" && (path.startsWith(`sitter/${accountId}/`) || path.startsWith(`business/${accountId}/`)));
  if (await removeProviderProfileImages(paths)) await AsyncStorage.removeItem(key);
}

export async function resolveSitterImage(sitter: SitterProfile | null): Promise<SitterProfile | null> {
  if (!sitter?.photoPath) return sitter;
  try {
    return { ...sitter, imageUri: await signedProviderProfileImageUrl(sitter.photoPath) };
  } catch {
    return { ...sitter, imageUri: null };
  }
}

function businessImagePaths(business: BusinessProfile | null): string[] {
  if (!business) return [];
  return [
    ...(business.imagePaths ?? []),
    ...business.services.flatMap((service) => service.imagePaths ?? []),
  ];
}

async function queueBusinessImageCleanup(accountId: string, paths: string[]) {
  if (!paths.length) return;
  const key = businessImageCleanupKey(accountId);
  const raw = await AsyncStorage.getItem(key);
  const queued: unknown = raw ? JSON.parse(raw) : [];
  const existing = Array.isArray(queued) ? queued.filter((path): path is string =>
    typeof path === "string" && path.startsWith(`${accountId}/`)) : [];
  await AsyncStorage.setItem(key, JSON.stringify([...new Set([...existing, ...paths])]));
}

async function flushBusinessImageCleanup(accountId: string) {
  const key = businessImageCleanupKey(accountId);
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return;
  const queued: unknown = JSON.parse(raw);
  if (!Array.isArray(queued)) return;
  const paths = queued.filter((path): path is string =>
    typeof path === "string" && path.startsWith(`${accountId}/`));
  if (await removeBusinessImages(paths)) await AsyncStorage.removeItem(key);
}

async function resolvePetPhotoUrls(owner: OwnerProfile | null): Promise<OwnerProfile | null> {
  if (!owner) return null;
  return {
    ...owner,
    pets: await Promise.all(owner.pets.map(async (pet) => ({
      ...pet,
      imageUri: pet.photoPath ? await signedPetPhotoUrl(pet.photoPath) : null,
    }))),
  };
}

async function queuePetPhotoCleanup(accountId: string, paths: string[]) {
  if (!paths.length) return;
  const key = petPhotoCleanupKey(accountId);
  const raw = await AsyncStorage.getItem(key);
  const queued: unknown = raw ? JSON.parse(raw) : [];
  const existing = Array.isArray(queued) ? queued.filter((path): path is string =>
    typeof path === "string" && path.startsWith(`${accountId}/`)) : [];
  await AsyncStorage.setItem(key, JSON.stringify([...new Set([...existing, ...paths])]));
}

async function flushPetPhotoCleanup(accountId: string) {
  const key = petPhotoCleanupKey(accountId);
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return;
  const queued: unknown = JSON.parse(raw);
  if (!Array.isArray(queued)) return;
  const paths = queued.filter((path): path is string =>
    typeof path === "string" && path.startsWith(`${accountId}/`));
  if (await removePetPhotos(paths)) await AsyncStorage.removeItem(key);
}

function restoreLocalPetPhotos(owner: OwnerProfile | null, raw: string | null): OwnerProfile | null {
  if (!owner || !raw) return owner;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return owner;
    return {
      ...owner,
      pets: owner.pets.map((pet, index) => {
        const saved = parsed[index];
        return pet.photoPath === undefined && saved && typeof saved === "object" &&
          saved.name === pet.name &&
          (saved.imageUri === null || typeof saved.imageUri === "string")
          ? { ...pet, imageUri: saved.imageUri }
          : pet;
      }),
    };
  } catch {
    return owner;
  }
}

function restoreLocalBusinessPhotos(business: BusinessProfile | null, raw: string | null): BusinessProfile | null {
  if (!business || !raw) return business;
  try {
    const photos: unknown = JSON.parse(raw);
    if (!photos || typeof photos !== "object") return business;
    const saved = photos as { imageUris?: unknown; services?: unknown };
    const images = Array.isArray(saved.imageUris) && saved.imageUris.every((uri) => typeof uri === "string")
      ? saved.imageUris : [];
    const services = Array.isArray(saved.services) ? saved.services : [];
    return {
      ...business,
      imageUris: business.imagePaths == null ? images : business.imageUris,
      services: business.services.map((service) => {
        const match = services.find((item) => item && typeof item === "object" && item.id === service.id);
        return {
          ...service,
          imageUris: service.imagePaths == null && match && Array.isArray(match.imageUris) && match.imageUris.every((uri: unknown) => typeof uri === "string")
            ? match.imageUris : service.imageUris,
        };
      }),
    };
  } catch {
    return business;
  }
}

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
    (item.weeklyWindows === undefined ||
      (!!item.weeklyWindows &&
        typeof item.weeklyWindows === "object" &&
        !Array.isArray(item.weeklyWindows) &&
        Object.entries(item.weeklyWindows).every(
          ([day, windows]) => /^[0-6]$/.test(day) &&
            Array.isArray(windows) && isValidTimeWindows(windows),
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
    (pet.weightKg === undefined || pet.weightKg === null || isValidWeightKg(pet.weightKg)) &&
    (pet.sizeCategory === undefined || pet.sizeCategory === null ||
      PET_SIZE_CATEGORIES.includes(pet.sizeCategory as PetSizeCategory)) &&
    (pet.weightUpdatedAt === undefined || pet.weightUpdatedAt === null ||
      (typeof pet.weightUpdatedAt === "string" && Number.isFinite(Date.parse(pet.weightUpdatedAt)))) &&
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
    && (pet.photoPath === undefined || pet.photoPath === null || typeof pet.photoPath === "string")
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
  "Dog Walking & Outings": "pet",
  "Vet Runs & Grooming Companion": "visit",
  "Overnight-Pet Sitting": "night",
  "Stay-in Pet Sitting": "pet",
  "Wedding Pet Handler": "visit",
};

function isAdditionalPricing(value: unknown): value is AdditionalPricingOptions {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const pricing = value as Record<string, unknown>;
  const validSizePricing = (candidate: unknown) => {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return false;
    const rates = candidate as Record<string, unknown>;
    return PET_SIZE_LABELS.every((label) => Number.isInteger(rates[label]) && Number(rates[label]) > 0 && Number(rates[label]) <= 100000);
  };
  if (!validSizePricing(pricing.sizeRates) ||
      (pricing.additionalDogRates !== undefined && !validSizePricing(pricing.additionalDogRates)) ||
      (pricing.additionalCatRate !== undefined &&
        (!Number.isInteger(pricing.additionalCatRate) || Number(pricing.additionalCatRate) <= 0 || Number(pricing.additionalCatRate) > 100000)) ||
      !Array.isArray(pricing.overtimeRates) || pricing.overtimeRates.length > 8) return false;
  return pricing.overtimeRates.every((rate) => rate && typeof rate === "object" && !Array.isArray(rate) &&
    typeof (rate as Record<string, unknown>).label === "string" &&
    ((rate as Record<string, unknown>).label as string).trim().length > 0 &&
    Number.isInteger((rate as Record<string, unknown>).amount) && Number((rate as Record<string, unknown>).amount) > 0 &&
    ((rate as Record<string, unknown>).unit === "minute" || (rate as Record<string, unknown>).unit === "hour"));
}

export function isSitterListing(value: unknown): value is SitterListing {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (item.addOns !== undefined && (!Array.isArray(item.addOns) || item.addOns.length > 3 ||
    !item.addOns.every((addOn) => addOn && typeof addOn === "object" && !Array.isArray(addOn) &&
      typeof (addOn as Record<string, unknown>).name === "string" &&
      ["Medication care", "Premium add-ons", "Meet & Greet"].includes((addOn as Record<string, unknown>).name as string) &&
      Number.isInteger((addOn as Record<string, unknown>).price) && Number((addOn as Record<string, unknown>).price) > 0 &&
      Number((addOn as Record<string, unknown>).price) <= 100000 &&
      ((addOn as Record<string, unknown>).description === undefined ||
        (typeof (addOn as Record<string, unknown>).description === "string" &&
          ((addOn as Record<string, unknown>).description as string).length <= 120))) ||
    new Set((item.addOns as { name: string }[]).map((addOn) => addOn.name)).size !== (item.addOns as unknown[]).length)) return false;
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
    item.services.length > 5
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
      entry.description.length > 120
    )
      return false;
    if (entry.additionalPricing !== undefined && !isAdditionalPricing(entry.additionalPricing)) return false;
    if (
      !Number.isInteger(entry.price) ||
      Number(entry.price) < 1 ||
      Number(entry.price) > 100000
    )
      return false;
    if (entry.scheduling !== undefined) {
      if (!entry.scheduling || typeof entry.scheduling !== "object" || Array.isArray(entry.scheduling))
        return false;
      const scheduling = entry.scheduling as Record<string, unknown>;
      const durationOptions = scheduling.durationOptions;
      if (durationOptions !== undefined &&
        (entry.name !== "Overnight-Pet Sitting" || !Array.isArray(durationOptions) ||
          durationOptions.length < 1 || durationOptions.length > 2 ||
          new Set(durationOptions).size !== durationOptions.length ||
          !durationOptions.every((value) => value === 720 || value === 1440))) return false;
      const overnight = scheduling.overnightAvailability;
      if (overnight !== undefined && (entry.name !== "Overnight care" ||
        !overnight || typeof overnight !== "object" || Array.isArray(overnight) ||
        !Array.isArray((overnight as Record<string, unknown>).weekdays) ||
        !(overnight as { weekdays: unknown[] }).weekdays.length ||
        !(overnight as { weekdays: unknown[] }).weekdays.every((day) =>
          Number.isInteger(day) && Number(day) >= 0 && Number(day) <= 6) ||
        new Set((overnight as { weekdays: unknown[] }).weekdays).size !==
          (overnight as { weekdays: unknown[] }).weekdays.length ||
        !(["checkIn", "checkOut"] as const).every((key) => {
          const window = (overnight as Record<string, unknown>)[key];
          if (!window || typeof window !== "object") return false;
          const { start, end } = window as { start?: unknown; end?: unknown };
          return typeof start === "string" && typeof end === "string" &&
            isValidTimeSlot(start) && isValidTimeSlot(end) && start < end;
        }))) return false;
      if (!Object.entries(scheduling).every(([key, amount]) =>
        key === "overnightAvailability" || key === "durationOptions" ? true :
        ["durationMinutes", "maxConcurrentAppointments", "minNoticeMinutes", "bufferMinutes"].includes(key) &&
        Number.isInteger(amount) && Number(amount) >= (key === "minNoticeMinutes" || key === "bufferMinutes" ? 0 : 1) &&
        (key !== "durationMinutes" || Number(amount) <= 1440)))
        return false;
    }
    names.add(entry.name);
  }
  if (names.has("Overnight care") !== Number(item.longStayNights) > 0 ||
    names.has("Overnight-Pet Sitting") && Number(item.longStayNights) !== 0)
    return false;
  return true;
}

export function hasCompleteSitterProfile(
  profile: SitterProfile | null,
  providerClassification: "independent" | "organization" = "independent",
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
  if (providerClassification === "organization") return true;
  if (schedule.mode === "custom")
    return (
      schedule.dates.length > 0 &&
      schedule.dates.every((date) => !!schedule.dateRanges?.[date])
    );
  if (schedule.mode === "weekly") return hasValidWeeklySchedule(schedule);
  return schedule.mode === "none" && profile.listing.services.length === 1 &&
    profile.listing.services[0].name === "Overnight care" &&
    !!profile.listing.services[0].scheduling?.overnightAvailability;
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
      (sitter.imageUri !== undefined && sitter.imageUri !== null && typeof sitter.imageUri !== "string") ||
      (sitter.photoPath !== undefined && sitter.photoPath !== null && typeof sitter.photoPath !== "string") ||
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
                weightKg: pet.weightKg === undefined ? null : pet.weightKg as number | null,
                sizeCategory: PET_SIZE_CATEGORIES.includes(pet.sizeCategory as PetSizeCategory)
                  ? pet.sizeCategory as PetSizeCategory : null,
                weightUpdatedAt: typeof pet.weightUpdatedAt === "string" ? pet.weightUpdatedAt : null,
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
                photoPath: typeof pet.photoPath === "string" ? pet.photoPath : null,
              }))
            : Array.from({ length: owner.petCount as number }, (_, index) => ({
                name: "",
                petType: undefined,
                weightKg: null,
                sizeCategory: null,
                weightUpdatedAt: null,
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
  const { role, accountId, providerClassification } = useRole();
  const [profiles, setProfiles] = useState<Profiles>(empty);
  const [isReady, setIsReady] = useState(false);
  const [loadedAccountId, setLoadedAccountId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadVersion = useRef(0);
  const currentAccountId = useRef(accountId);

  useEffect(() => {
    currentAccountId.current = accountId;
  }, [accountId]);

  const retryLoad = useCallback(async () => {
    const version = ++loadVersion.current;
    setIsReady(false);
    setError(null);
    try {
      if (isBackendRequested) {
        if (!isBackendConfigured) {
          setProfiles(empty);
          setLoadedAccountId(null);
          setIsReady(true);
          return true;
        }
        if (!accountId) {
          setProfiles(empty);
          setLoadedAccountId(null);
          setIsReady(true);
          return true;
        }
        const [remote, remoteBusiness, remoteSitter, photosRaw, businessPhotosRaw] = await Promise.all([
          role === "owner" ? apiRequest<{ owner: OwnerProfile | null }>("/v1/me/owner") : Promise.resolve({ owner: null }),
          role === "pet-business" ? apiRequest<{ business: BusinessProfile | null }>("/v1/me/business") : Promise.resolve({ business: null }),
          role === "sitter" ? apiRequest<{ sitter: SitterProfile | null }>("/v1/me/sitter") : Promise.resolve({ sitter: null }),
          AsyncStorage.getItem(ownerPhotoKey(accountId)),
          AsyncStorage.getItem(businessPhotoKey(accountId)),
        ]);
        const [ownerWithPhotos, businessWithImages, sitterWithImage] = await Promise.all([
          resolvePetPhotoUrls(remote.owner),
          resolveBusinessImages(remoteBusiness.business),
          resolveSitterImage(remoteSitter.sitter),
        ]);
        if (version === loadVersion.current && currentAccountId.current === accountId) {
          setProfiles({ owner: restoreLocalPetPhotos(ownerWithPhotos, photosRaw), sitter: sitterWithImage, business: restoreLocalBusinessPhotos(businessWithImages, businessPhotosRaw) });
          setLoadedAccountId(accountId);
          setIsReady(true);
          void flushPetPhotoCleanup(accountId).catch(() => undefined);
          void flushBusinessImageCleanup(accountId).catch(() => undefined);
          void flushProviderProfileImageCleanup(accountId).catch(() => undefined);
        }
        return true;
      }
      const loaded = parseProfiles(await AsyncStorage.getItem(PROFILE_STORAGE_KEY));
      const cleaned = removeLegacyPrefills(loaded);
      if (cleaned !== loaded)
        await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(cleaned));
      if (version === loadVersion.current) {
        setProfiles(cleaned);
        setIsReady(true);
      }
      return true;
    } catch {
      if (version === loadVersion.current && currentAccountId.current === accountId)
        setError("Your profiles could not be loaded. Please try again.");
      return false;
    }
  }, [accountId, role]);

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
        await AsyncStorage.setItem(
          isBackendRequested && accountId ? `${PROFILE_STORAGE_KEY}/${accountId}` : PROFILE_STORAGE_KEY,
          JSON.stringify(next),
        );
        setProfiles(next);
      } catch {
        setError("Your profile could not be saved. Please try again.");
        throw new Error("Could not save profile");
      }
    },
    [isReady, accountId],
  );

  const saveOwner = useCallback(
    async (owner: OwnerProfile) => {
      if (isBackendRequested) {
        if (!isBackendConfigured) throw new Error("Backend is not configured.");
        if (!accountId || !isReady) throw new Error("Your account is still loading.");
        const uploaded: string[] = [];
        let committed = false;
        try {
          const pets: PetProfile[] = [];
          for (const pet of owner.pets) {
            let photoPath: string | null = null;
            if (pet.imageUri && pet.photoPath && /^https?:\/\//.test(pet.imageUri)) {
              photoPath = pet.photoPath;
            } else if (pet.imageUri) {
              photoPath = await uploadPetPhoto(accountId, pet.imageUri);
              uploaded.push(photoPath);
            }
            pets.push({ ...pet, imageUri: null, photoPath });
          }
          const saved = await apiRequest<{ owner: OwnerProfile }>("/v1/me/owner", {
            method: "PUT",
            body: JSON.stringify({ ...owner, pets }),
          });
          committed = true;
          let resolved: OwnerProfile;
          try {
            resolved = (await resolvePetPhotoUrls(saved.owner)) ?? saved.owner;
          } catch {
            resolved = { ...saved.owner, pets: saved.owner.pets.map((pet, index) => ({
              ...pet, imageUri: owner.pets[index]?.imageUri ?? null,
            })) };
          }
          if (currentAccountId.current === accountId)
            setProfiles((current) => ({ ...current, owner: resolved }));
          const oldPaths = new Set(profiles.owner?.pets.map((pet) => pet.photoPath).filter((path): path is string => !!path) ?? []);
          const retained = new Set(saved.owner.pets.map((pet) => pet.photoPath).filter((path): path is string => !!path));
          const removed = [...oldPaths].filter((path) => !retained.has(path));
          try {
            await queuePetPhotoCleanup(accountId, removed);
            await flushPetPhotoCleanup(accountId);
            await AsyncStorage.removeItem(ownerPhotoKey(accountId));
          } catch {
            // Profile data is already committed; the next load retries queued cleanup.
          }
          setError(null);
        } catch (cause) {
          if (!committed && uploaded.length) {
            try {
              await queuePetPhotoCleanup(accountId, uploaded);
              await flushPetPhotoCleanup(accountId);
            } catch {
              // A failed cleanup can leave an unreferenced private object.
            }
          }
          setError("Your owner profile could not be saved. Please try again.");
          throw cause;
        }
        return;
      }
      await save({ ...profiles, owner });
    },
    [accountId, isReady, profiles, save],
  );
  const saveSitter = useCallback(async (sitter: SitterProfile) => {
    if (isBackendRequested) {
      if (!isBackendConfigured || !isReady || !accountId) throw new Error("Your account is still loading.");
      if (role !== "sitter" || !hasCompleteSitterProfile(sitter,
        providerClassification === "organization" ? "organization" : "independent"))
        throw new Error("Complete your sitter profile before saving.");
      let uploaded: string | null = null;
      let committed = false;
      try {
        const photoPath = sitter.photoPath ?? (sitter.imageUri
          ? await uploadProviderProfileImage("sitter", accountId, sitter.imageUri) : null);
        if (photoPath !== sitter.photoPath) uploaded = photoPath;
        const saved = await apiRequest<{ sitter: SitterProfile }>("/v1/me/sitter", {
          method: "PUT",
          body: JSON.stringify({ ...sitter, imageUri: null, photoPath }),
        });
        committed = true;
        const resolved = await resolveSitterImage(saved.sitter);
        if (currentAccountId.current === accountId)
          setProfiles((current) => ({ ...current, sitter: resolved?.imageUri ? resolved : { ...saved.sitter, imageUri: sitter.imageUri } }));
        if (profiles.sitter?.photoPath && profiles.sitter.photoPath !== photoPath) {
          try {
            await queueProviderProfileImageCleanup(accountId, [profiles.sitter.photoPath]);
            await flushProviderProfileImageCleanup(accountId);
          } catch { /* Retry cleanup on the next profile load. */ }
        }
      } catch (cause) {
        if (!committed && uploaded) {
          try {
            await queueProviderProfileImageCleanup(accountId, [uploaded]);
            await flushProviderProfileImageCleanup(accountId);
          } catch { /* A failed cleanup can leave an unreferenced object. */ }
        }
        throw cause;
      }
      return;
    }
    await save({ ...profiles, sitter });
  }, [profiles, save, isReady, accountId, role, providerClassification]);
  const saveBusiness = useCallback(
    async (input: BusinessProfileInput) => {
      if (
        role !== "pet-business" ||
        !accountId ||
        (profiles.business && profiles.business.ownerAccountId !== accountId)
      ) {
        throw new Error("Only this business's owner can edit it.");
      }
      const business: BusinessProfile = {
        ...input,
        id: profiles.business?.id ?? `business-${accountId}`,
        ownerAccountId: accountId,
      };
      if (!isBusinessProfile(business))
        throw new Error("Complete the business profile.");
      if (isBackendRequested) {
        if (!isBackendConfigured || !isReady) throw new Error("Your account is still loading.");
        const previous = profiles.business;
        const pathByUri = new Map<string, string>();
        const remember = (uris: string[], paths: string[] | null | undefined) => {
          uris.forEach((uri, index) => {
            if (paths?.[index]) pathByUri.set(uri, paths[index]);
          });
        };
        if (previous) {
          remember(previous.imageUris, previous.imagePaths);
          previous.services.forEach((service) => remember(service.imageUris, service.imagePaths));
        }
        const uploaded: string[] = [];
        let committed = false;
        let uploadedLogo: string | null = null;
        try {
          const preparePaths = async (uris: string[]) => {
            const paths: string[] = [];
            for (const uri of uris) {
              let path = pathByUri.get(uri);
              if (!path) {
                path = await uploadBusinessImage(accountId, uri);
                uploaded.push(path);
              }
              paths.push(path);
            }
            return paths;
          };
          const imagePaths = await preparePaths(input.imageUris);
          const logoPath = input.logoPath ?? (input.logoUri
            ? await uploadProviderProfileImage("business", accountId, input.logoUri) : null);
          if (logoPath !== input.logoPath) uploadedLogo = logoPath;
          const services = [];
          for (const service of input.services) {
            services.push({ ...service, imageUris: [], imagePaths: await preparePaths(service.imageUris) });
          }
          const saved = await apiRequest<{ business: BusinessProfile }>("/v1/me/business", {
            method: "PUT",
            body: JSON.stringify({ ...input, logoUri: null, logoPath, imageUris: [], imagePaths, services }),
          });
          committed = true;
          let resolved: BusinessProfile;
          try {
            resolved = (await resolveBusinessImages(saved.business)) ?? saved.business;
          } catch {
            resolved = {
              ...saved.business,
              logoUri: input.logoUri,
              imageUris: input.imageUris,
              services: saved.business.services.map((service) => ({
                ...service,
                imageUris: input.services.find((item) => item.id === service.id)?.imageUris ?? [],
              })),
            };
          }
          if (currentAccountId.current === accountId)
            setProfiles((current) => ({ ...current, business: resolved }));
          const retained = new Set(businessImagePaths(saved.business));
          const removed = businessImagePaths(previous).filter((path) => !retained.has(path));
          try {
            await queueBusinessImageCleanup(accountId, removed);
            await flushBusinessImageCleanup(accountId);
            await AsyncStorage.removeItem(businessPhotoKey(accountId));
          } catch {
            // The committed listing remains usable; later loads retry queued cleanup.
          }
          if (previous?.logoPath && previous.logoPath !== logoPath) {
            try {
              await queueProviderProfileImageCleanup(accountId, [previous.logoPath]);
              await flushProviderProfileImageCleanup(accountId);
            } catch { /* The committed logo reference is unaffected. */ }
          }
        } catch (cause) {
          if (!committed && uploaded.length) {
            try {
              await queueBusinessImageCleanup(accountId, uploaded);
              await flushBusinessImageCleanup(accountId);
            } catch {
              // A failed cleanup can leave an unreferenced private object.
            }
          }
          if (!committed && uploadedLogo) {
            try {
              await queueProviderProfileImageCleanup(accountId, [uploadedLogo]);
              await flushProviderProfileImageCleanup(accountId);
            } catch { /* A failed cleanup can leave an unreferenced object. */ }
          }
          throw cause;
        }
        return;
      }
      await save({ ...profiles, business });
    },
    [role, accountId, profiles, isReady, save],
  );
  const value = useMemo(
    () => ({
      ...(isBackendRequested && loadedAccountId !== accountId ? empty : profiles),
      isReady: isReady && (!isBackendConfigured || loadedAccountId === accountId),
      error,
      saveOwner,
      saveSitter,
      saveBusiness,
      retryLoad,
    }),
    [profiles, isReady, loadedAccountId, accountId, error, saveOwner, saveSitter, saveBusiness, retryLoad],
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
