import AsyncStorage from "@react-native-async-storage/async-storage";

import { AVAILABILITY_STORAGE_KEYS } from "@/features/availability/AvailabilityStore";
import {
  BOOKING_STORAGE_KEY,
  LEGACY_BOOKING_DRAFT_STORAGE_KEY,
} from "@/features/bookings/BookingStore";
import { BUSINESS_REVIEWS_STORAGE_KEY } from "@/features/businesses/BusinessReviewsStore";
import { PROFILE_STORAGE_KEY } from "@/features/profiles/ProfileStore";
import { ROLE_STORAGE_KEY } from "@/features/roles/RoleStore";

export async function resetLocalData(accountId: string): Promise<void> {
  const keys = [
    PROFILE_STORAGE_KEY,
    BOOKING_STORAGE_KEY,
    LEGACY_BOOKING_DRAFT_STORAGE_KEY,
    BUSINESS_REVIEWS_STORAGE_KEY,
    ...Object.values(AVAILABILITY_STORAGE_KEYS),
    ROLE_STORAGE_KEY,
    `@petsy/user-changes/v1/${accountId}`,
  ];
  const before = await AsyncStorage.multiGet(keys);
  try {
    await AsyncStorage.multiRemove(keys);
    const after = await AsyncStorage.multiGet(keys);
    if (after.some(([, value]) => value !== null))
      throw new Error("Saved data could not be cleared.");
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
