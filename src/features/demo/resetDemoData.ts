import AsyncStorage from "@react-native-async-storage/async-storage";

import { AVAILABILITY_STORAGE_KEYS } from "@/features/availability/AvailabilityStore";
import { BOOKING_STORAGE_KEY } from "@/features/bookings/BookingStore";
import { BUSINESS_REVIEWS_STORAGE_KEY } from "@/features/businesses/BusinessReviewsStore";
import { PROFILE_STORAGE_KEY } from "@/features/profiles/ProfileStore";
import { ROLE_STORAGE_KEY } from "@/features/roles/RoleStore";
import { CURRENT_SITTER_ID } from "@/features/sitters/sampleSitters";

import { userChangesKey } from "./userChanges";

function objectValue(raw: string, label: string): Record<string, unknown> {
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(`Invalid ${label}`);
  return value as Record<string, unknown>;
}

function arrayValue(raw: string, label: string): Record<string, unknown>[] {
  const value: unknown = JSON.parse(raw);
  if (
    !Array.isArray(value) ||
    value.some(
      (item) => !item || typeof item !== "object" || Array.isArray(item),
    )
  )
    throw new Error(`Invalid ${label}`);
  return value as Record<string, unknown>[];
}

export function resetValues(
  values: Record<string, string | null>,
  accountId: string,
  ownerEmail: string | undefined,
): [string, string][] {
  const writes: [string, string][] = [];
  const update = (key: string, value: unknown) => {
    const serialized = JSON.stringify(value);
    if (values[key] !== serialized) writes.push([key, serialized]);
  };
  const profilesRaw = values[PROFILE_STORAGE_KEY];
  if (profilesRaw !== null) {
    const profiles = objectValue(profilesRaw, "profiles");
    const business = profiles.business;
    update(PROFILE_STORAGE_KEY, {
      ...profiles,
      owner: null,
      sitter: null,
      business:
        business &&
        typeof business === "object" &&
        (business as Record<string, unknown>).ownerAccountId === accountId
          ? null
          : (business ?? null),
    });
  }

  const bookingsRaw = values[BOOKING_STORAGE_KEY];
  if (bookingsRaw !== null) {
    const email = ownerEmail?.trim().toLowerCase();
    const bookings = arrayValue(bookingsRaw, "bookings");
    update(
      BOOKING_STORAGE_KEY,
      bookings.filter((booking) => {
        if (typeof booking.id !== "string")
          throw new Error("Invalid booking identifier");
        if (booking.id.startsWith("demo-owner-")) return false;
        if (booking.ownerAccountId === accountId) return false;
        return (
          !email ||
          typeof booking.ownerAccountId === "string" ||
          typeof booking.ownerContact !== "string" ||
          booking.ownerContact.trim().toLowerCase() !== email
        );
      }),
    );
  }

  const reviewsRaw = values[BUSINESS_REVIEWS_STORAGE_KEY];
  if (reviewsRaw !== null) {
    const reviews = arrayValue(reviewsRaw, "business reviews");
    update(
      BUSINESS_REVIEWS_STORAGE_KEY,
      reviews.filter((review) => review.reviewerAccountId !== accountId),
    );
  }

  for (const key of Object.values(AVAILABILITY_STORAGE_KEYS)) {
    const raw = values[key];
    if (raw === null) continue;
    const availability = objectValue(raw, "availability");
    if (CURRENT_SITTER_ID in availability) {
      const { [CURRENT_SITTER_ID]: _currentSitter, ...others } = availability;
      update(key, others);
    }
  }
  writes.push([userChangesKey(accountId), "false"]);
  return writes;
}

export async function resetDemoData(
  accountId: string,
  ownerEmail: string | undefined,
): Promise<void> {
  const markerKey = userChangesKey(accountId);
  const keys = [
    PROFILE_STORAGE_KEY,
    BOOKING_STORAGE_KEY,
    BUSINESS_REVIEWS_STORAGE_KEY,
    ...Object.values(AVAILABILITY_STORAGE_KEYS),
    ROLE_STORAGE_KEY,
    markerKey,
  ];
  const before = await AsyncStorage.multiGet(keys);
  const snapshot = Object.fromEntries(before) as Record<string, string | null>;
  const writes = resetValues(snapshot, accountId, ownerEmail);
  try {
    await AsyncStorage.multiSet(writes);
    await AsyncStorage.removeItem(ROLE_STORAGE_KEY);
    const after = new Map(await AsyncStorage.multiGet(keys));
    if (
      after.get(ROLE_STORAGE_KEY) !== null ||
      writes.some(([key, expected]) => after.get(key) !== expected)
    )
      throw new Error("Reset data was not saved.");
  } catch (error) {
    const present = before.filter(
      (entry): entry is [string, string] => entry[1] !== null,
    );
    const absent = before
      .filter((entry) => entry[1] === null)
      .map(([key]) => key);
    try {
      if (present.length) await AsyncStorage.multiSet(present);
      if (absent.length) await AsyncStorage.multiRemove(absent);
    } catch {
      throw new Error("Reset failed and saved data could not be restored.");
    }
    throw error;
  }
}
