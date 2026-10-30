import { datesInRange, isValidIsoDate } from "@/features/availability/dates";
import { isValidTimeSlot } from "@/features/availability/timeSlots";
import {
  hasCompleteSitterProfile,
  useProfiles,
  type PetProfile,
  type SitterProfile,
} from "@/features/profiles/ProfileStore";
import { isValidEmail } from "@/features/profiles/email";
import { isPetAgeRange } from "@/features/profiles/petAge";
import { isPetGender, isPetType } from "@/features/profiles/petOptions";
import { useRole } from "@/features/roles/RoleStore";
import { CURRENT_SITTER_ID } from "@/features/sitters/localSitter";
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

export const BOOKING_STORAGE_KEY = "@petsy/booking-requests/v1";
const STORAGE_KEY = BOOKING_STORAGE_KEY;
export const LEGACY_BOOKING_DRAFT_STORAGE_KEY = "@petsy/care-request-drafts/v1";

export type BookingStatus =
  | "draft"
  | "pending"
  | "accepted"
  | "declined"
  | "cancelled"
  | "completed";
export type BookingPet = Pick<
  PetProfile,
  | "name"
  | "petType"
  | "gender"
  | "birthday"
  | "ageRange"
  | "breed"
  | "temperament"
  | "details"
  | "careNeeds"
>;

export type BookingInput = {
  sitterId: string;
  sitterName: string;
  ownerName: string;
  ownerAddress?: string;
  ownerContact: string;
  serviceName: string;
  petCount: number;
  pets: BookingPet[];
  petDetails: string;
  dates: string[];
  timePreference: string;
  timeEnd?: string;
  timeOvernight?: boolean;
  careNotes: string;
  introPreferred: boolean;
};

export type Booking = BookingInput & {
  id: string;
  createdAt: string;
  status: BookingStatus;
  ownerAccountId?: string;
  completedAt?: string;
  rating?: { score: number; comment: string; createdAt: string };
};

// The saved profile email is the owner identifier in this local-only data model.
export function isBookingOwner(
  booking: Pick<Booking, "ownerContact">,
  email: string | undefined,
): boolean {
  const bookingEmail = booking.ownerContact.trim().toLowerCase();
  return (
    isValidEmail(bookingEmail) && bookingEmail === email?.trim().toLowerCase()
  );
}

type BookingStoreValue = {
  bookings: Booking[];
  isReady: boolean;
  error: string | null;
  createBooking: (input: BookingInput) => Promise<Booking>;
  respondToBooking: (
    id: string,
    status: "accepted" | "declined",
  ) => Promise<void>;
  cancelBooking: (id: string) => Promise<void>;
  completeBooking: (id: string) => Promise<void>;
  deleteDraft: (id: string) => Promise<void>;
  rateBooking: (id: string, score: number, comment: string) => Promise<void>;
  retryLoad: () => Promise<boolean>;
  waitForIdle: () => Promise<void>;
  getCurrentBookings: () => Booking[];
};

const BookingContext = createContext<BookingStoreValue | null>(null);

type StoredBooking = Omit<Booking, "pets"> & { pets?: BookingPet[] };
type LegacyBooking = Omit<StoredBooking, "dates"> & {
  startDate: string;
  endDate: string;
};

function isBookingPet(value: unknown): value is BookingPet {
  if (!value || typeof value !== "object") return false;
  const pet = value as Record<string, unknown>;
  return (
    typeof pet.name === "string" &&
    (pet.petType === undefined || isPetType(pet.petType)) &&
    (pet.gender === undefined || isPetGender(pet.gender)) &&
    typeof pet.birthday === "string" &&
    (pet.ageRange === undefined ||
      pet.ageRange === null ||
      isPetAgeRange(pet.ageRange)) &&
    typeof pet.breed === "string" &&
    typeof pet.temperament === "string" &&
    typeof pet.details === "string" &&
    typeof pet.careNeeds === "string"
  );
}

function legacyDates(
  startDate: string,
  endDate: string,
  serviceName: string,
): string[] {
  const dates = datesInRange(startDate, endDate);
  // Existing overnight requests used endDate as checkout, not a care night.
  return serviceName === "Overnight care" && dates.length > 1
    ? dates.slice(0, -1)
    : dates;
}

function isStoredBooking(
  value: unknown,
): value is StoredBooking | LegacyBooking {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.createdAt === "string" &&
    [
      "draft",
      "pending",
      "accepted",
      "declined",
      "cancelled",
      "completed",
    ].includes(String(item.status)) &&
    typeof item.sitterId === "string" &&
    typeof item.sitterName === "string" &&
    typeof item.ownerName === "string" &&
    (item.ownerAccountId === undefined ||
      typeof item.ownerAccountId === "string") &&
    (item.ownerAddress === undefined ||
      typeof item.ownerAddress === "string") &&
    typeof item.ownerContact === "string" &&
    typeof item.serviceName === "string" &&
    Number.isInteger(item.petCount) &&
    (item.pets === undefined ||
      (Array.isArray(item.pets) && item.pets.every(isBookingPet))) &&
    typeof item.petDetails === "string" &&
    ((Array.isArray(item.dates) &&
      item.dates.length > 0 &&
      item.dates.every(
        (date) => typeof date === "string" && isValidIsoDate(date),
      )) ||
      (typeof item.startDate === "string" &&
        typeof item.endDate === "string" &&
        legacyDates(item.startDate, item.endDate, String(item.serviceName))
          .length > 0)) &&
    typeof item.timePreference === "string" &&
    (item.timeEnd === undefined ||
      (typeof item.timeEnd === "string" && isValidTimeSlot(item.timeEnd))) &&
    (item.timeOvernight === undefined ||
      typeof item.timeOvernight === "boolean") &&
    typeof item.careNotes === "string" &&
    typeof item.introPreferred === "boolean" &&
    (item.completedAt === undefined ||
      (typeof item.completedAt === "string" &&
        !Number.isNaN(Date.parse(item.completedAt)))) &&
    (item.rating === undefined ||
      (typeof item.rating === "object" &&
        item.rating !== null &&
        Number.isInteger((item.rating as Record<string, unknown>).score) &&
        Number((item.rating as Record<string, unknown>).score) >= 1 &&
        Number((item.rating as Record<string, unknown>).score) <= 5 &&
        typeof (item.rating as Record<string, unknown>).comment === "string" &&
        typeof (item.rating as Record<string, unknown>).createdAt === "string"))
  );
}

function parseBookings(raw: string | null): Booking[] {
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isStoredBooking))
    throw new Error("Invalid saved bookings");
  return parsed.map((item: StoredBooking | LegacyBooking) => {
    let booking: Booking;
    if ("dates" in item)
      booking = {
        ...item,
        pets: item.pets ?? [],
        dates: [...new Set(item.dates)].sort(),
      };
    else {
      const { startDate, endDate, ...legacy } = item;
      booking = {
        ...legacy,
        pets: item.pets ?? [],
        dates: legacyDates(startDate, endDate, item.serviceName),
      };
    }
    return booking;
  });
}

function migrateDrafts(raw: string | null): Booking[] {
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Invalid saved drafts");
  return parsed.map((value) => {
    if (!value || typeof value !== "object")
      throw new Error("Invalid saved draft");
    const item = value as Record<string, unknown>;
    if (
      typeof item.id !== "string" ||
      typeof item.createdAt !== "string" ||
      typeof item.sitterId !== "string" ||
      typeof item.sitterName !== "string" ||
      typeof item.serviceName !== "string" ||
      !Number.isInteger(item.petCount) ||
      typeof item.petDetails !== "string" ||
      typeof item.startDate !== "string" ||
      typeof item.endDate !== "string" ||
      typeof item.timePreference !== "string" ||
      typeof item.careNotes !== "string" ||
      typeof item.introPreferred !== "boolean"
    )
      throw new Error("Invalid saved draft");
    const dates = legacyDates(item.startDate, item.endDate, item.serviceName);
    if (dates.length === 0) throw new Error("Invalid saved draft dates");
    return {
      id: item.id,
      createdAt: item.createdAt,
      sitterId: item.sitterId,
      sitterName: item.sitterName,
      ownerName: "",
      ownerContact: "",
      serviceName: item.serviceName,
      petCount: item.petCount as number,
      pets: [],
      petDetails: item.petDetails,
      dates,
      timePreference: item.timePreference,
      careNotes: item.careNotes,
      introPreferred: item.introPreferred,
      status: "draft",
    };
  });
}

function normalizeStoredBookings(
  bookings: Booking[],
  sitter: SitterProfile | null,
): Booking[] {
  const oldListingIds = new Set([
    "mika-reyes",
    "paolo-santos",
    "bea-cruz",
    "carla-lim",
    "lia-ramos",
    "joel-del-rosario",
    "hazel-ong",
    "rafael-abad",
    "trisha-mercado",
    "enzo-navarro",
    "camille-tan",
    "omar-velasco",
  ]);
  const localSitterName =
    hasCompleteSitterProfile(sitter) && sitter
      ? sitter.name.trim().toLowerCase()
      : null;
  return bookings.flatMap((booking): Booking[] => {
    if (booking.id.startsWith("demo-")) return [];
    if (
      booking.sitterId === "mika-reyes" &&
      localSitterName &&
      booking.sitterName.trim().toLowerCase() === localSitterName
    )
      return [{ ...booking, sitterId: CURRENT_SITTER_ID }];
    if (oldListingIds.has(booking.sitterId)) return [];
    return [booking];
  });
}

export function BookingProvider({ children }: PropsWithChildren) {
  const { owner, sitter } = useProfiles();
  const { accountId } = useRole();
  const ownerEmail = owner?.email;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bookingsRef = useRef<Booking[]>([]);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const lastSavedJsonRef = useRef<string | null>(null);
  const readyRef = useRef(false);

  const retryLoad = useCallback(
    async () => {
      setError(null);
      if (!readyRef.current) setIsReady(false);
      const operation = queueRef.current.then(async () => {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const loaded = normalizeStoredBookings(
          stored === null
            ? migrateDrafts(
                await AsyncStorage.getItem(LEGACY_BOOKING_DRAFT_STORAGE_KEY),
              )
            : parseBookings(stored),
          sitter,
        );
        const serialized = JSON.stringify(loaded);
        if (stored !== serialized)
          await AsyncStorage.setItem(STORAGE_KEY, serialized);
        if (serialized !== lastSavedJsonRef.current) {
          bookingsRef.current = loaded;
          lastSavedJsonRef.current = serialized;
          setBookings(loaded);
        }
        readyRef.current = true;
        setIsReady(true);
        return true;
      });
      queueRef.current = operation.then(
        () => undefined,
        () => undefined,
      );
      try {
        return await operation;
      } catch {
        setError("Bookings could not be loaded. Please try again.");
        return false;
      }
    },
    [sitter],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void retryLoad();
    }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad]);

  const commit = useCallback(
    (operation: () => Promise<void>): Promise<void> => {
      if (!isReady)
        return Promise.reject(new Error("Bookings are still loading."));
      const result = queueRef.current.then(operation);
      queueRef.current = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
    [isReady],
  );

  const createBooking = useCallback(
    async (input: BookingInput): Promise<Booking> => {
      const booking: Booking = {
        ...input,
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
        createdAt: new Date().toISOString(),
        status: "pending",
        ownerAccountId: accountId ?? undefined,
      };
      await commit(async () => {
        const next = [booking, ...bookingsRef.current];
        const serialized = JSON.stringify(next);
        await AsyncStorage.setItem(STORAGE_KEY, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      });
      return booking;
    },
    [commit, accountId],
  );

  const respondToBooking = useCallback(
    (id: string, status: "accepted" | "declined") =>
      commit(async () => {
        const current = bookingsRef.current.find((item) => item.id === id);
        if (!current || current.status !== "pending")
          throw new Error("Booking is no longer pending.");
        const next = bookingsRef.current.map((item) =>
          item.id === id ? { ...item, status } : item,
        );
        const serialized = JSON.stringify(next);
        await AsyncStorage.setItem(STORAGE_KEY, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit],
  );

  const cancelBooking = useCallback(
    (id: string) =>
      commit(async () => {
        const current = bookingsRef.current.find((item) => item.id === id);
        if (
          !current ||
          (current.status !== "pending" && current.status !== "accepted")
        )
          throw new Error("This booking can no longer be cancelled.");
        const next = bookingsRef.current.map((item) =>
          item.id === id ? { ...item, status: "cancelled" as const } : item,
        );
        const serialized = JSON.stringify(next);
        await AsyncStorage.setItem(STORAGE_KEY, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit],
  );

  const completeBooking = useCallback(
    (id: string) =>
      commit(async () => {
        const current = bookingsRef.current.find((item) => item.id === id);
        if (!current || current.status !== "accepted")
          throw new Error("Only accepted bookings can be completed.");
        if (!isBookingOwner(current, ownerEmail))
          throw new Error("Only the booking owner can confirm completion.");
        const completedAt = new Date().toISOString();
        const next = bookingsRef.current.map((item) =>
          item.id === id
            ? { ...item, status: "completed" as const, completedAt }
            : item,
        );
        const serialized = JSON.stringify(next);
        await AsyncStorage.setItem(STORAGE_KEY, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit, ownerEmail],
  );

  const rateBooking = useCallback(
    (id: string, score: number, comment: string) =>
      commit(async () => {
        const current = bookingsRef.current.find((item) => item.id === id);
        if (!current || current.status !== "completed" || current.rating)
          throw new Error("This booking is not ready for a rating.");
        if (!isBookingOwner(current, ownerEmail))
          throw new Error("Only the booking owner can rate this sitter.");
        if (
          !Number.isInteger(score) ||
          score < 1 ||
          score > 5 ||
          comment.trim().length > 500
        )
          throw new Error("Enter a rating from 1 to 5 and a short comment.");
        const rating = {
          score,
          comment: comment.trim(),
          createdAt: new Date().toISOString(),
        };
        const next = bookingsRef.current.map((item) =>
          item.id === id ? { ...item, rating } : item,
        );
        const serialized = JSON.stringify(next);
        await AsyncStorage.setItem(STORAGE_KEY, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit, ownerEmail],
  );

  const deleteDraft = useCallback(
    (id: string) =>
      commit(async () => {
        const current = bookingsRef.current.find((item) => item.id === id);
        if (!current || current.status !== "draft")
          throw new Error("Only saved drafts can be removed.");
        const next = bookingsRef.current.filter((item) => item.id !== id);
        const serialized = JSON.stringify(next);
        await AsyncStorage.setItem(STORAGE_KEY, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit],
  );

  const getCurrentBookings = useCallback(() => bookingsRef.current, []);
  const waitForIdle = useCallback(() => queueRef.current, []);
  const value = useMemo(
    () => ({
      bookings,
      isReady,
      error,
      createBooking,
      respondToBooking,
      cancelBooking,
      completeBooking,
      deleteDraft,
      rateBooking,
      retryLoad,
      waitForIdle,
      getCurrentBookings,
    }),
    [
      bookings,
      isReady,
      error,
      createBooking,
      respondToBooking,
      cancelBooking,
      completeBooking,
      deleteDraft,
      rateBooking,
      retryLoad,
      waitForIdle,
      getCurrentBookings,
    ],
  );
  return (
    <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
  );
}

export function useBookings() {
  const value = useContext(BookingContext);
  if (!value)
    throw new Error("useBookings must be used inside BookingProvider.");
  return value;
}
