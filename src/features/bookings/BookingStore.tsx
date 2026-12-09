import { datesInRange, isValidIsoDate } from "@/features/availability/dates";
import { useAvailability } from "@/features/availability/AvailabilityStore";
import { isValidTimeSlot } from "@/features/availability/timeSlots";
import {
  hasCompleteSitterProfile,
  useProfiles,
  type PetProfile,
  type SitterProfile,
  type SitterPaymentInfo,
} from "@/features/profiles/ProfileStore";
import { isValidEmail } from "@/features/profiles/email";
import { isPetAgeRange } from "@/features/profiles/petAge";
import { isPetGender, isPetType } from "@/features/profiles/petOptions";
import { useRole } from "@/features/roles/RoleStore";
import { CURRENT_SITTER_ID } from "@/features/sitters/localSitter";
import { useSitterDirectory } from "@/features/sitters/SitterDirectoryStore";
import { apiRequest } from "@/lib/api";
import { deviceStorageKey, isBackendConfigured, isBackendRequested } from "@/lib/backendConfig";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";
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
const BOOKING_POLL_MS = 30_000;

type BookingRevision = { revision: string; count: number };
function revisionKey({ revision, count }: BookingRevision) {
  if (!/^\d+$/.test(revision) || !Number.isSafeInteger(count) || count < 0)
    throw new Error("Invalid booking revision response.");
  return `${revision}:${count}`;
}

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
  | "sizeCategory"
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
  catalogServiceId?: string;
  estimateId?: string;
  petCount: number;
  pets: BookingPet[];
  selectedPetIndices?: number[];
  petDetails: string;
  dates: string[];
  timePreference: string;
  overnightStay?: boolean;
  checkOutTime?: string;
  timePreferences?: Record<string, string>;
  schedulingFlexibility?: "specific" | "flexible";
  schedulingInstructions?: string;
  timeEnd?: string;
  timeEnds?: Record<string, string>;
  timeOvernight?: boolean;
  servicePrice?: number;
  serviceUnit?: "pet" | "visit" | "walk" | "night";
  serviceDurationMinutes?: number;
  careNotes: string;
  introPreferred: boolean;
};

export type Booking = BookingInput & {
  providerClassification?: "independent" | "organization";
  scheduleConfirmed?: boolean;
  quotationRequired?: boolean;
  ownerQuoteState?: "review" | "approved" | "declined" | "revision_requested";
  requestedSchedule?: { dates: string[]; timePreference: string; timePreferences?: Record<string, string>;
    checkOutTime?: string; schedulingFlexibility?: "specific" | "flexible" };
  acceptedQuotation?: { quoteId: string; version: number; totalCentavos: number;
    lineItems: BookingQuote["lineItems"] };
  pricingSnapshot?: import("./useCatalogEstimate").EstimateResult["snapshot"];
  id: string;
  revision?: string;
  createdAt: string;
  status: BookingStatus;
  scheduleEntries?: {
    date: string;
    startsAt: string;
    endsAt: string;
    serviceName: string;
    durationMinutes: number;
    rateAmount: number;
    rateUnit: NonNullable<BookingInput["serviceUnit"]>;
  }[];
  ownerAccountId?: string;
  completedAt?: string;
  rating?: { score: number; comment: string; createdAt: string };
};

export type BookingPaymentInfo = {
  paymentInfo: SitterPaymentInfo;
  providerName: string;
  contactEmail: string | null;
  facebookUrl: string | null;
};

export type BookingSchedule = {
  dates: string[]; timePreference: string; timePreferences?: Record<string, string>;
  checkOutTime?: string; durationMinutes: number;
};
type QuoteResponse = { action: string; note: string; actorId: string; proposedSchedule?: BookingSchedule | null };

export type BookingQuoteLineItem = {
  kind: "service" | "size" | "additional_pet" | "transportation" | "meet_greet" | "add_on" | "custom" | "discount";
  label: string;
  amountCentavos: number;
  quantity?: number;
  unit?: string;
  explanation?: string;
  discountMethod?: "flat" | "percentage";
  discountPercentBasisPoints?: number;
};

export type BookingQuote = { id: string; version: number; schedule: BookingSchedule;
  lineItems: BookingQuoteLineItem[];
  totalCentavos: number; explanation: string; responses?: QuoteResponse[] };

export function bookingQuoteLineLabel(line: BookingQuoteLineItem) {
  if (line.kind !== "discount" || line.discountMethod !== "percentage" ||
      typeof line.discountPercentBasisPoints !== "number" || !Number.isInteger(line.discountPercentBasisPoints)) return line.label;
  const percentage = line.discountPercentBasisPoints / 100;
  const percentageText = Number.isInteger(percentage) ? String(percentage) :
    percentage.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return `${line.label} (${percentageText}%)`;
}

// Local legacy records use the saved email. Server records use the verified account ID.
export function isBookingOwner(
  booking: Pick<Booking, "ownerContact" | "ownerAccountId">,
  email: string | undefined,
  accountId?: string | null,
): boolean {
  if (booking.ownerAccountId && accountId) return booking.ownerAccountId === accountId;
  const bookingEmail = booking.ownerContact.trim().toLowerCase();
  return (
    isValidEmail(bookingEmail) && bookingEmail === email?.trim().toLowerCase()
  );
}

type BookingStoreValue = {
  bookings: Booking[];
  isReady: boolean;
  error: string | null;
  syncError: string | null;
  createBooking: (input: BookingInput) => Promise<Booking>;
  respondToBooking: (
    id: string,
    status: "accepted" | "declined",
  ) => Promise<void>;
  getBookingQuotes: (id: string) => Promise<BookingQuote[]>;
  getBookingPaymentInfo: (id: string) => Promise<BookingPaymentInfo>;
  createBookingQuote: (id: string, quote: Omit<BookingQuote, "id" | "version" | "totalCentavos" | "responses">) => Promise<BookingQuote>;
  respondToBookingQuote: (id: string, quoteId: string, action: "approved" | "declined" | "revision_requested",
    note?: string, proposedSchedule?: BookingSchedule) => Promise<void>;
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
    (pet.sizeCategory === undefined || pet.sizeCategory === null ||
      ["Small", "Medium", "Large", "XL/Giant"].includes(String(pet.sizeCategory))) &&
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
    (item.overnightStay === undefined || typeof item.overnightStay === "boolean") &&
    (item.checkOutTime === undefined ||
      (typeof item.checkOutTime === "string" && isValidTimeSlot(item.checkOutTime))) &&
    (item.timePreferences === undefined ||
      (typeof item.timePreferences === "object" && item.timePreferences !== null &&
        Object.entries(item.timePreferences).every(([date, time]) =>
          isValidIsoDate(date) && typeof time === "string" && isValidTimeSlot(time)))) &&
    (item.timeEnds === undefined ||
      (typeof item.timeEnds === "object" && item.timeEnds !== null &&
        Object.entries(item.timeEnds).every(([date, time]) =>
          isValidIsoDate(date) && typeof time === "string" && isValidTimeSlot(time)))) &&
    (item.timeEnd === undefined ||
      (typeof item.timeEnd === "string" && isValidTimeSlot(item.timeEnd))) &&
    (item.timeOvernight === undefined ||
      typeof item.timeOvernight === "boolean") &&
    (item.servicePrice === undefined ||
      (Number.isInteger(item.servicePrice) && Number(item.servicePrice) >= 1)) &&
    (item.serviceUnit === undefined ||
      item.serviceUnit === "pet" || item.serviceUnit === "visit" || item.serviceUnit === "walk" || item.serviceUnit === "night") &&
    (item.serviceDurationMinutes === undefined ||
      (Number.isInteger(item.serviceDurationMinutes) && Number(item.serviceDurationMinutes) >= 1 && Number(item.serviceDurationMinutes) <= 1440)) &&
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
  providerClassification: "independent" | "organization" | null,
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
    hasCompleteSitterProfile(sitter, providerClassification === "organization" ? "organization" : "independent") && sitter
      ? sitter.name.trim().toLowerCase()
      : null;
  return bookings.flatMap((booking): Booking[] => {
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

function fromServer(booking: Booking, accountId: string | null): Booking {
  return booking.sitterId === `sitter-${accountId}`
    ? { ...booking, sitterId: CURRENT_SITTER_ID }
    : booking;
}

export function BookingProvider({ children }: PropsWithChildren) {
  const { owner, sitter } = useProfiles();
  const { retryLoad: retryAvailability } = useAvailability();
  const { retryLoad: retrySitters } = useSitterDirectory();
  const { accountId, role, providerOperational, providerClassification } = useRole();
  const canLoadBookings = role === "owner" || role === "sitter" && providerOperational;
  const storageKey = deviceStorageKey(STORAGE_KEY, accountId);
  const ownerEmail = owner?.email;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const bookingsRef = useRef<Booking[]>([]);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const lastSavedJsonRef = useRef<string | null>(null);
  const readyRef = useRef(false);
  const revisionRef = useRef<string | null>(null);
  const pollingRef = useRef(false);

  const retryLoad = useCallback(
    async () => {
      setError(null);
      setSyncError(null);
      if (!readyRef.current) setIsReady(false);
      const operation = queueRef.current.then(async () => {
        if (isBackendConfigured) {
          if (!accountId || !canLoadBookings) {
            bookingsRef.current = [];
            revisionRef.current = null;
            setBookings([]);
            readyRef.current = true;
            setIsReady(true);
            return true;
          }
          const result = await apiRequest<{ bookings: Booking[] } & BookingRevision>("/v1/bookings");
          const loaded = result.bookings.map((booking) => fromServer(booking, accountId));
          bookingsRef.current = loaded;
          revisionRef.current = revisionKey(result);
          setBookings(loaded);
          readyRef.current = true;
          setIsReady(true);
          return true;
        }
        const stored = await AsyncStorage.getItem(storageKey);
        const loaded = normalizeStoredBookings(
          stored === null && !isBackendRequested
            ? migrateDrafts(
                await AsyncStorage.getItem(LEGACY_BOOKING_DRAFT_STORAGE_KEY),
              )
            : parseBookings(stored),
          sitter,
          providerClassification,
        );
        const serialized = JSON.stringify(loaded);
        if (stored !== serialized)
          await AsyncStorage.setItem(storageKey, serialized);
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
        if (isBackendConfigured && readyRef.current)
          setSyncError("Bookings could not be refreshed. We will retry while the app is open.");
        else setError("Bookings could not be loaded. Please try again.");
        return false;
      }
    },
    [sitter, storageKey, accountId, canLoadBookings, providerClassification],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void retryLoad();
    }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad]);

  const checkForChanges = useCallback(async () => {
    if (!isBackendConfigured || !accountId || !canLoadBookings || pollingRef.current) return;
    pollingRef.current = true;
    try {
      if (!readyRef.current || revisionRef.current === null) {
        await retryLoad();
        return;
      }
      const revision = await apiRequest<BookingRevision>("/v1/bookings/revision");
      if (revisionKey(revision) !== revisionRef.current) {
        const loaded = await retryLoad();
        if (loaded) await Promise.allSettled([retryAvailability(), retrySitters()]);
      } else setSyncError(null);
    } catch {
      setSyncError("Could not check for booking updates. We will retry while the app is open.");
    } finally {
      pollingRef.current = false;
    }
  }, [accountId, canLoadBookings, retryLoad, retryAvailability, retrySitters]);

  useEffect(() => {
    if (!isBackendConfigured || !accountId || !canLoadBookings) return;
    const isActive = () => Platform.OS === "web"
      ? document.visibilityState === "visible"
      : AppState.currentState === "active";
    const checkIfActive = () => { if (isActive()) void checkForChanges(); };
    const interval = setInterval(checkIfActive, BOOKING_POLL_MS);
    const appState = Platform.OS === "web" ? null : AppState.addEventListener("change", (state) => {
      if (state === "active") void checkForChanges();
    });
    if (Platform.OS === "web") document.addEventListener("visibilitychange", checkIfActive);
    return () => {
      clearInterval(interval);
      appState?.remove();
      if (Platform.OS === "web") document.removeEventListener("visibilitychange", checkIfActive);
    };
  }, [accountId, canLoadBookings, checkForChanges]);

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
      if (isBackendConfigured) {
        let saved: Booking | null = null;
        await commit(async () => {
          const result = await apiRequest<{ booking: Booking }>("/v1/bookings", {
            method: "POST", body: JSON.stringify(input),
          });
          saved = fromServer(result.booking, accountId);
          const next = [saved, ...bookingsRef.current];
          bookingsRef.current = next;
          setBookings(next);
        });
        return saved!;
      }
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
        await AsyncStorage.setItem(storageKey, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      });
      return booking;
    },
    [commit, accountId, storageKey],
  );

  const respondToBooking = useCallback(
    (id: string, status: "accepted" | "declined") =>
      commit(async () => {
        if (isBackendConfigured) {
          const result = await apiRequest<{ booking: Booking }>(`/v1/bookings/${id}/status`, {
            method: "PUT", body: JSON.stringify({ status }),
          });
          const updated = fromServer(result.booking, accountId);
          const next = bookingsRef.current.map((item) => item.id === id ? updated : item);
          bookingsRef.current = next;
          setBookings(next);
          return;
        }
        const current = bookingsRef.current.find((item) => item.id === id);
        if (!current || current.status !== "pending")
          throw new Error("Booking is no longer pending.");
        const next = bookingsRef.current.map((item) =>
          item.id === id ? { ...item, status } : item,
        );
        const serialized = JSON.stringify(next);
        await AsyncStorage.setItem(storageKey, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit, storageKey, accountId],
  );

  const getBookingQuotes = useCallback(async (id: string) => {
    if (!isBackendConfigured) return [];
    const result = await apiRequest<{ quotes: BookingQuote[]; responses: (QuoteResponse & { quoteId: string })[] }>(`/v1/bookings/${id}/quotes`);
    return result.quotes.map((quote) => ({ ...quote, responses: result.responses
      .filter((item) => item.quoteId === quote.id)
      .map(({ quoteId: _quoteId, ...item }) => item) }));
  }, []);
  const getBookingPaymentInfo = useCallback(async (id: string) => {
    return apiRequest<BookingPaymentInfo>(`/v1/bookings/${id}/payment-info`);
  }, []);
  const createBookingQuote = useCallback(async (id: string,
    quote: Omit<BookingQuote, "id" | "version" | "totalCentavos" | "responses">) => {
    const result = await apiRequest<{ quote: BookingQuote }>(`/v1/bookings/${id}/quotes`, {
      method: "POST", body: JSON.stringify(quote),
    });
    return result.quote;
  }, []);
  const respondToBookingQuote = useCallback(async (id: string, quoteId: string,
    action: "approved" | "declined" | "revision_requested", note = "", proposedSchedule?: BookingSchedule) => {
    await apiRequest(`/v1/bookings/${id}/quotes/${quoteId}/respond`, {
      method: "POST", body: JSON.stringify({ action, note, proposedSchedule }),
    });
    await retryLoad();
  }, [retryLoad]);

  const cancelBooking = useCallback(
    (id: string) =>
      commit(async () => {
        if (isBackendConfigured) {
          const result = await apiRequest<{ booking: Booking }>(`/v1/bookings/${id}/status`, {
            method: "PUT", body: JSON.stringify({ status: "cancelled" }),
          });
          const updated = fromServer(result.booking, accountId);
          const next = bookingsRef.current.map((item) => item.id === id ? updated : item);
          bookingsRef.current = next;
          setBookings(next);
          return;
        }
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
        await AsyncStorage.setItem(storageKey, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit, storageKey, accountId],
  );

  const completeBooking = useCallback(
    (id: string) =>
      commit(async () => {
        if (isBackendConfigured) {
          const result = await apiRequest<{ booking: Booking }>(`/v1/bookings/${id}/status`, {
            method: "PUT", body: JSON.stringify({ status: "completed" }),
          });
          const updated = fromServer(result.booking, accountId);
          const next = bookingsRef.current.map((item) => item.id === id ? updated : item);
          bookingsRef.current = next;
          setBookings(next);
          return;
        }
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
        await AsyncStorage.setItem(storageKey, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit, ownerEmail, storageKey, accountId],
  );

  const rateBooking = useCallback(
    (id: string, score: number, comment: string) =>
      commit(async () => {
        if (isBackendConfigured) {
          const result = await apiRequest<{ booking: Booking }>(`/v1/bookings/${id}/rating`, {
            method: "POST", body: JSON.stringify({ score, comment }),
          });
          const updated = fromServer(result.booking, accountId);
          const next = bookingsRef.current.map((item) => item.id === id ? updated : item);
          bookingsRef.current = next;
          setBookings(next);
          return;
        }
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
        await AsyncStorage.setItem(storageKey, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit, ownerEmail, storageKey, accountId],
  );

  const deleteDraft = useCallback(
    (id: string) =>
      commit(async () => {
        const current = bookingsRef.current.find((item) => item.id === id);
        if (!current || current.status !== "draft")
          throw new Error("Only saved drafts can be removed.");
        const next = bookingsRef.current.filter((item) => item.id !== id);
        const serialized = JSON.stringify(next);
        await AsyncStorage.setItem(storageKey, serialized);
        lastSavedJsonRef.current = serialized;
        bookingsRef.current = next;
        setBookings(next);
      }),
    [commit, storageKey],
  );

  const getCurrentBookings = useCallback(() => bookingsRef.current, []);
  const waitForIdle = useCallback(() => queueRef.current, []);
  const value = useMemo(
    () => ({
      bookings,
      isReady,
      error,
      syncError,
      createBooking,
      respondToBooking,
      getBookingQuotes,
      getBookingPaymentInfo,
      createBookingQuote,
      respondToBookingQuote,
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
      syncError,
      createBooking,
      respondToBooking,
      getBookingQuotes,
      getBookingPaymentInfo,
      createBookingQuote,
      respondToBookingQuote,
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
