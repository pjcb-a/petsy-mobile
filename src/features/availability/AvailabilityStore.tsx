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

import { useProfiles, type Schedule } from "@/features/profiles/ProfileStore";
import { useRole } from "@/features/roles/RoleStore";
import { CURRENT_SITTER_ID } from "@/features/sitters/localSitter";
import { useSitterDirectory } from "@/features/sitters/SitterDirectoryStore";
import { serviceDurationMinutes } from "@/features/sitters/model";
import { apiRequest, publicApiRequest } from "@/lib/api";
import { deviceStorageKey, isBackendConfigured, isBackendRequested } from "@/lib/backendConfig";

import { isValidIsoDate, todayIso } from "./dates";
import {
  isValidTimeRange,
  isValidTimeSlot,
  isValidTimeWindows,
  minuteOf,
  rangesFromSlots,
  startsWithinRanges,
  type TimeRange,
} from "./timeSlots";
import { weeklyWindowsForDay } from "./weeklySchedule";
import { shouldFetchOwnAvailability } from "./availabilityRequestPolicy";

export const AVAILABILITY_STORAGE_KEYS = {
  overrides: "@petsy/availability-overrides/v2",
  legacy: "@petsy/unavailable-dates/v1",
  times: "@petsy/availability-times/v1",
  ranges: "@petsy/availability-ranges/v1",
} as const;
const KEY = AVAILABILITY_STORAGE_KEYS.overrides;
const OLD_KEY = AVAILABILITY_STORAGE_KEYS.legacy;
const TIME_KEY = AVAILABILITY_STORAGE_KEYS.times;
const RANGE_KEY = AVAILABILITY_STORAGE_KEYS.ranges;
export type DateAvailability = { mode: "regular" | "closed" | "custom"; windows: TimeRange[] };
type SavedOverride = boolean | { mode: "closed" } | { mode: "custom"; windows: TimeRange[] };
type Overrides = Record<string, Record<string, SavedOverride>>;
type Times = Record<string, Record<string, string[]>>;
type Ranges = Record<string, Record<string, TimeRange>>;
type RemoteAvailability = {
  sitterId: string; date: string; closed: boolean | null; range: TimeRange | null;
  overrideType?: "closed" | "custom"; ranges?: TimeRange[] | null;
};
type RemoteOccupancy = { sitterId: string; date: string };
const OLD_LOCAL_SITTER_ID = "mika-reyes";

type AvailabilityValue = {
  isReady: boolean;
  revision: number;
  error: string | null;
  isBlocked: (sitterId: string, date: string) => boolean;
  isDateClosed: (sitterId: string, date: string) => boolean;
  isDateOccupied: (sitterId: string, date: string) => boolean;
  getBookableTimes: (
    sitterId: string,
    date: string,
    serviceName: string,
  ) => string[];
  getRanges: (sitterId: string, date: string) => TimeRange[];
  getDateAvailability: (sitterId: string, date: string) => DateAvailability;
  setDateAvailability: (sitterId: string, date: string, availability: DateAvailability) => Promise<void>;
  setDateRanges: (
    sitterId: string,
    dates: string[],
    range: TimeRange,
  ) => Promise<void>;
  toggleDate: (sitterId: string, date: string) => Promise<void>;
  retryLoad: () => Promise<boolean>;
};

const AvailabilityContext = createContext<AvailabilityValue | null>(null);

function scheduledBlocked(
  schedule: Schedule | undefined,
  date: string,
): boolean {
  if (!schedule || schedule.mode === "none") return false;
  if (schedule.mode === "custom") return !schedule.dates.includes(date);
  const [year, month, day] = date.split("-").map(Number);
  return !schedule.weekdays.includes(
    new Date(year, month - 1, day, 12).getDay(),
  );
}

function weekdayFor(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day, 12).getDay();
}

function parseOverrides(raw: string): Overrides {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Invalid availability");
  for (const dates of Object.values(parsed)) {
    if (!dates || typeof dates !== "object" || Array.isArray(dates))
      throw new Error("Invalid dates");
    for (const [date, blocked] of Object.entries(dates))
      if (!isValidIsoDate(date) || !(typeof blocked === "boolean" ||
        (!!blocked && typeof blocked === "object" && !Array.isArray(blocked) &&
          (("mode" in blocked && blocked.mode === "closed") ||
            ("mode" in blocked && blocked.mode === "custom" && "windows" in blocked &&
              Array.isArray(blocked.windows) && blocked.windows.length > 0 && isValidTimeWindows(blocked.windows))))))
        throw new Error("Invalid override");
  }
  return parsed as Overrides;
}

function parseTimes(raw: string | null): Times {
  if (raw === null) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Invalid available times");
  for (const dates of Object.values(parsed)) {
    if (!dates || typeof dates !== "object" || Array.isArray(dates))
      throw new Error("Invalid available times");
    for (const [date, slots] of Object.entries(dates)) {
      if (
        !isValidIsoDate(date) ||
        !Array.isArray(slots) ||
        !slots.every(
          (slot) => typeof slot === "string" && isValidTimeSlot(slot),
        )
      )
        throw new Error("Invalid available time slot");
    }
  }
  return parsed as Times;
}

function parseRanges(raw: string | null): Ranges {
  if (raw === null) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Invalid available ranges");
  for (const dates of Object.values(parsed)) {
    if (!dates || typeof dates !== "object" || Array.isArray(dates))
      throw new Error("Invalid available ranges");
    for (const [date, range] of Object.entries(dates)) {
      if (!isValidIsoDate(date) || !isValidTimeRange(range))
        throw new Error("Invalid available range");
    }
  }
  return parsed as Ranges;
}

function migrateOld(raw: string | null): Overrides {
  if (raw === null) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Invalid old availability");
  const next: Overrides = {};
  for (const [sitterId, dates] of Object.entries(parsed)) {
    if (
      !Array.isArray(dates) ||
      !dates.every((date) => typeof date === "string" && isValidIsoDate(date))
    )
      throw new Error("Invalid old dates");
    next[sitterId] = Object.fromEntries(dates.map((date) => [date, true]));
  }
  return next;
}

function currentSitterEntries<T>(
  saved: Record<string, Record<string, T>>,
  keepOldLocalSitter: boolean,
): Record<string, Record<string, T>> {
  const entries = {
    ...(keepOldLocalSitter ? saved[OLD_LOCAL_SITTER_ID] ?? {} : {}),
    ...(saved[CURRENT_SITTER_ID] ?? {}),
  };
  return Object.keys(entries).length ? { [CURRENT_SITTER_ID]: entries } : {};
}

export function AvailabilityProvider({ children }: PropsWithChildren) {
  const { sitter, isReady: profilesReady } = useProfiles();
  const { profiles: directoryProfiles } = useSitterDirectory();
  const directorySchedules = useMemo(
    () => new Map(directoryProfiles.map((item) => [item.id, item.profile.schedule])),
    [directoryProfiles],
  );
  const directoryServices = useMemo(
    () => new Map(directoryProfiles.map((item) => [item.id, item.profile.listing?.services ?? []])),
    [directoryProfiles],
  );
  const { accountId, role, providerOperational, providerClassification } = useRole();
  const loadOwnAvailability = shouldFetchOwnAvailability(role, providerOperational, providerClassification);
  const overrideKey = deviceStorageKey(KEY, accountId);
  const timeKey = deviceStorageKey(TIME_KEY, accountId);
  const rangeKey = deviceStorageKey(RANGE_KEY, accountId);
  const [revision, setRevision] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const overridesRef = useRef<Overrides>({});
  const timesRef = useRef<Times>({});
  const rangesRef = useRef<Ranges>({});
  const occupancyRef = useRef<Record<string, Set<string>>>({});
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  const retryLoad = useCallback(async () => {
    if (!profilesReady) return false;
    setError(null);
    setIsReady(false);
    try {
      await queueRef.current;
      if (isBackendConfigured) {
        const read = accountId ? apiRequest : publicApiRequest;
        const [result, occupied, own, ownOccupied] = await Promise.all([
          read<{ availability: RemoteAvailability[] }>("/v1/sitter-availability"),
          read<{ occupancy: RemoteOccupancy[] }>("/v1/sitter-occupancy"),
          loadOwnAvailability ? apiRequest<{ availability: RemoteAvailability[] }>("/v1/me/sitter/availability")
            : Promise.resolve(null),
          loadOwnAvailability ? apiRequest<{ occupancy: RemoteOccupancy[] }>("/v1/me/sitter/occupancy")
            : Promise.resolve(null),
        ]);
        const nextOverrides: Overrides = {};
        const nextRanges: Ranges = {};
        const nextOccupancy: Record<string, Set<string>> = {};
        const ownId = `sitter-${accountId}`;
        for (const item of [...occupied.occupancy.filter((entry) => !loadOwnAvailability || entry.sitterId !== ownId),
          ...(ownOccupied?.occupancy ?? [])]) {
          const id = item.sitterId === ownId ? CURRENT_SITTER_ID : item.sitterId;
          (nextOccupancy[id] ??= new Set()).add(item.date);
        }
        for (const item of [...result.availability.filter((entry) => !loadOwnAvailability || entry.sitterId !== ownId),
          ...(own?.availability ?? [])]) {
          const id = item.sitterId === ownId ? CURRENT_SITTER_ID : item.sitterId;
          if (item.overrideType === "closed")
            (nextOverrides[id] ??= {})[item.date] = { mode: "closed" };
          else if (item.overrideType === "custom") {
            if (!item.ranges?.length || !isValidTimeWindows(item.ranges))
              throw new Error("Invalid date availability");
            (nextOverrides[id] ??= {})[item.date] = { mode: "custom", windows: item.ranges };
          } else {
            if (item.closed !== null) (nextOverrides[id] ??= {})[item.date] = item.closed;
            if (item.range) (nextRanges[id] ??= {})[item.date] = item.range;
          }
        }
        overridesRef.current = nextOverrides;
        rangesRef.current = nextRanges;
        occupancyRef.current = nextOccupancy;
        timesRef.current = {};
        setRevision((current) => current + 1);
        setIsReady(true);
        return true;
      }
      const raw = await AsyncStorage.getItem(overrideKey);
      const parsed =
        raw === null && !isBackendRequested
          ? migrateOld(await AsyncStorage.getItem(OLD_KEY))
          : parseOverrides(raw ?? "{}");
      const timesRaw = await AsyncStorage.getItem(timeKey);
      const rangesRaw = await AsyncStorage.getItem(rangeKey);
      const parsedTimes = parseTimes(timesRaw);
      const parsedRanges = parseRanges(rangesRaw);
      const keepOldLocalSitter = !isBackendRequested && sitter !== null;
      const loaded = currentSitterEntries(parsed, keepOldLocalSitter);
      const loadedTimes = currentSitterEntries(parsedTimes, keepOldLocalSitter);
      const loadedRanges = currentSitterEntries(parsedRanges, keepOldLocalSitter);
      const updates: [string, string][] = [];
      if (raw === null || JSON.stringify(loaded) !== JSON.stringify(parsed))
        updates.push([overrideKey, JSON.stringify(loaded)]);
      if (timesRaw !== null && JSON.stringify(loadedTimes) !== JSON.stringify(parsedTimes))
        updates.push([timeKey, JSON.stringify(loadedTimes)]);
      if (rangesRaw !== null && JSON.stringify(loadedRanges) !== JSON.stringify(parsedRanges))
        updates.push([rangeKey, JSON.stringify(loadedRanges)]);
      if (updates.length) await AsyncStorage.multiSet(updates);
      overridesRef.current = loaded;
      timesRef.current = loadedTimes;
      rangesRef.current = loadedRanges;
      occupancyRef.current = {};
      setRevision((current) => current + 1);
      setIsReady(true);
      return true;
    } catch {
      setError("Availability could not be loaded. Please try again.");
      return false;
    }
  }, [profilesReady, sitter, accountId, loadOwnAvailability, overrideKey, timeKey, rangeKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void retryLoad();
    }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad]);

  const baseBlocked = useCallback(
    (sitterId: string, date: string) => {
      const schedule = sitterId === CURRENT_SITTER_ID
        ? sitter?.schedule
        : directorySchedules.get(sitterId);
      return scheduledBlocked(schedule, date);
    },
    [sitter, directorySchedules],
  );
  const isDateClosed = useCallback(
    (sitterId: string, date: string) => {
      const override = overridesRef.current[sitterId]?.[date];
      return typeof override === "boolean" ? override
        : override ? override.mode === "closed" : baseBlocked(sitterId, date);
    },
    [baseBlocked],
  );
  const isDateOccupied = useCallback(
    (sitterId: string, date: string) => occupancyRef.current[sitterId]?.has(date) ?? false,
    [],
  );
  const getConfiguredTimeSlots = useCallback(
    (sitterId: string, date: string) => {
      const schedule = sitterId === CURRENT_SITTER_ID
        ? sitter?.schedule
        : directorySchedules.get(sitterId);
      return timesRef.current[sitterId]?.[date] ??
        schedule?.weeklyTimeSlots?.[String(weekdayFor(date))] ?? [];
    },
    [sitter, directorySchedules],
  );
  const getRanges = useCallback(
    (sitterId: string, date: string): TimeRange[] => {
      const override = overridesRef.current[sitterId]?.[date];
      if (override && typeof override !== "boolean")
        return override.mode === "custom" ? override.windows : [];
      const dateRange = rangesRef.current[sitterId]?.[date];
      if (dateRange) return [dateRange];
      const legacyDateSlots = timesRef.current[sitterId]?.[date];
      if (legacyDateSlots) return rangesFromSlots(legacyDateSlots);
      const schedule = sitterId === CURRENT_SITTER_ID
        ? sitter?.schedule
        : directorySchedules.get(sitterId);
      if (schedule) {
        if (schedule.mode === "custom") {
          const savedDate = schedule.dateRanges?.[date];
          return savedDate ? [savedDate] : [];
        }
        if (schedule.mode !== "weekly") return [];
        return weeklyWindowsForDay(schedule, weekdayFor(date));
      }
      return [];
    },
    [sitter, directorySchedules],
  );
  const getDateAvailability = useCallback((sitterId: string, date: string): DateAvailability => {
    const override = overridesRef.current[sitterId]?.[date];
    if (override && typeof override !== "boolean")
      return override.mode === "custom"
        ? { mode: "custom", windows: override.windows }
        : { mode: "closed", windows: [] };
    if (override === true) return { mode: "closed", windows: [] };
    const range = rangesRef.current[sitterId]?.[date];
    if (range) return { mode: "custom", windows: [range] };
    const slots = timesRef.current[sitterId]?.[date];
    if (slots?.length) return { mode: "custom", windows: rangesFromSlots(slots) };
    return { mode: "regular", windows: [] };
  }, []);
  const isBlocked = useCallback(
    (sitterId: string, date: string) => {
      return (
        isDateClosed(sitterId, date) || getRanges(sitterId, date).length === 0
      );
    },
    [isDateClosed, getRanges],
  );
  const getTimeSlots = useCallback(
    (sitterId: string, date: string) => {
      if (isBlocked(sitterId, date)) return [];
      const override = overridesRef.current[sitterId]?.[date];
      if (override && typeof override !== "boolean" && override.mode === "custom")
        return startsWithinRanges(override.windows);
      const dateRange = rangesRef.current[sitterId]?.[date];
      if (dateRange) return startsWithinRanges([dateRange]);
      const legacyDate = timesRef.current[sitterId]?.[date];
      if (legacyDate) return legacyDate;
      const savedDate =
        sitterId === CURRENT_SITTER_ID && sitter?.schedule?.mode === "custom"
          ? sitter.schedule.dateRanges?.[date]
          : undefined;
      if (savedDate) return startsWithinRanges([savedDate]);
      const schedule = sitterId === CURRENT_SITTER_ID
        ? sitter?.schedule
        : directorySchedules.get(sitterId);
      const weeklyWindows = schedule?.mode === "weekly"
        ? schedule.weeklyWindows?.[String(weekdayFor(date))]
        : undefined;
      if (weeklyWindows) return startsWithinRanges(weeklyWindows);
      const weekly =
        sitterId === CURRENT_SITTER_ID && sitter?.schedule?.mode === "weekly"
          ? sitter.schedule.weeklyRanges?.[String(weekdayFor(date))]
          : undefined;
      if (weekly) return startsWithinRanges([weekly]);
      const configured =
        sitterId === CURRENT_SITTER_ID && sitter?.schedule?.mode !== "weekly"
          ? []
          : getConfiguredTimeSlots(sitterId, date);
      return configured.length
        ? configured
        : startsWithinRanges(getRanges(sitterId, date));
    },
    [isBlocked, sitter, directorySchedules, getConfiguredTimeSlots, getRanges],
  );
  const getBookableTimes = useCallback(
    (sitterId: string, date: string, serviceName: string): string[] => {
      const service = (sitterId === CURRENT_SITTER_ID
        ? sitter?.listing?.services : directoryServices.get(sitterId))
        ?.find((item) => item.name === serviceName);
      if (!service) return [];
      const overnight = service.scheduling?.overnightAvailability;
      if (serviceName === "Overnight care" && overnight) {
        const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
        if (!overnight.weekdays.includes(weekday) ||
          getDateAvailability(sitterId, date).mode === "closed") return [];
        const times: string[] = [];
        const first = minuteOf(overnight.checkIn.start);
        const last = minuteOf(overnight.checkIn.end);
        for (let minute = first; minute <= last; minute += 30)
          times.push(`${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`);
        if (times.at(-1) !== overnight.checkIn.end) times.push(overnight.checkIn.end);
        return times;
      }
      if (isBlocked(sitterId, date)) return [];
      if (serviceName === "Overnight care")
        return [
          ...new Set(
            getRanges(sitterId, date)
              .filter((range) => range.overnight)
              .map((range) => range.start),
          ),
        ].sort();
      return service.scheduling?.durationMinutes === undefined
        ? getTimeSlots(sitterId, date)
        : startsWithinRanges(getRanges(sitterId, date), serviceDurationMinutes(service));
    },
    [isBlocked, sitter, directoryServices, getRanges, getTimeSlots, getDateAvailability],
  );

  const setDateAvailability = useCallback(
    (sitterId: string, date: string, availability: DateAvailability): Promise<void> => {
      if (!isReady) return Promise.reject(new Error("Availability is still loading."));
      if (isBackendRequested && !isBackendConfigured)
        return Promise.reject(new Error("Petsy is not connected to its API."));
      if (!isValidIsoDate(date) || date < todayIso())
        return Promise.reject(new Error("Choose a current or future date."));
      if (availability.mode === "custom"
        ? availability.windows.length === 0 || !isValidTimeWindows(availability.windows)
        : availability.windows.length > 0)
        return Promise.reject(new Error("Choose valid, non-overlapping availability windows."));
      const operation = queueRef.current.then(async () => {
        if (isBackendConfigured && sitterId !== CURRENT_SITTER_ID)
          throw new Error("Only your calendar can be changed.");
        const sitterOverrides = { ...(overridesRef.current[sitterId] ?? {}) };
        const sitterRanges = { ...(rangesRef.current[sitterId] ?? {}) };
        const sitterTimes = { ...(timesRef.current[sitterId] ?? {}) };
        if (availability.mode === "regular") delete sitterOverrides[date];
        else sitterOverrides[date] = availability.mode === "closed"
          ? { mode: "closed" }
          : { mode: "custom", windows: availability.windows.map((window) => ({ ...window })) };
        delete sitterRanges[date];
        delete sitterTimes[date];
        const nextOverrides = { ...overridesRef.current, [sitterId]: sitterOverrides };
        const nextRanges = { ...rangesRef.current, [sitterId]: sitterRanges };
        const nextTimes = { ...timesRef.current, [sitterId]: sitterTimes };
        if (isBackendConfigured) {
          await apiRequest(`/v1/me/sitter/availability/${date}`, {
            method: "PUT",
            body: JSON.stringify(availability.mode === "custom"
              ? { mode: "custom", windows: availability.windows }
              : { mode: availability.mode === "regular" ? "weekly" : "closed" }),
          });
        } else {
          await AsyncStorage.multiSet([
            [overrideKey, JSON.stringify(nextOverrides)],
            [rangeKey, JSON.stringify(nextRanges)],
            [timeKey, JSON.stringify(nextTimes)],
          ]);
        }
        overridesRef.current = nextOverrides;
        rangesRef.current = nextRanges;
        timesRef.current = nextTimes;
        setError(null);
        setRevision((current) => current + 1);
      });
      queueRef.current = operation.then(() => undefined, () => undefined);
      return operation.catch((cause) => {
        setError("Availability could not be saved. Please try again.");
        throw cause;
      });
    },
    [isReady, overrideKey, rangeKey, timeKey],
  );

  const setDateRanges = useCallback(
    (sitterId: string, dates: string[], range: TimeRange): Promise<void> => {
      if (!isReady)
        return Promise.reject(new Error("Availability is still loading."));
      if (
        !isValidTimeRange(range) ||
        dates.length === 0 ||
        dates.some((date) => !isValidIsoDate(date) || date < todayIso())
      )
        return Promise.reject(
          new Error("Choose valid future dates and times."),
        );
      const operation = queueRef.current.then(async () => {
        const sitterRanges = { ...(rangesRef.current[sitterId] ?? {}) };
        const sitterOverrides = { ...(overridesRef.current[sitterId] ?? {}) };
        for (const date of dates) {
          sitterRanges[date] = range;
          sitterOverrides[date] = false;
        }
        const nextRanges = { ...rangesRef.current, [sitterId]: sitterRanges };
        const nextOverrides = {
          ...overridesRef.current,
          [sitterId]: sitterOverrides,
        };
        if (isBackendConfigured) {
          if (sitterId !== CURRENT_SITTER_ID) throw new Error("Only your calendar can be changed.");
          await apiRequest("/v1/me/sitter/availability", {
            method: "PUT", body: JSON.stringify({ dates, range }),
          });
        } else {
          await AsyncStorage.multiSet([
            [rangeKey, JSON.stringify(nextRanges)],
            [overrideKey, JSON.stringify(nextOverrides)],
          ]);
        }
        rangesRef.current = nextRanges;
        overridesRef.current = nextOverrides;
        setError(null);
        setRevision((current) => current + 1);
      });
      queueRef.current = operation.then(
        () => undefined,
        () => undefined,
      );
      return operation.catch(() => {
        setError("Available times could not be saved. Please try again.");
        throw new Error("Could not save available times");
      });
    },
    [isReady, rangeKey, overrideKey],
  );

  const toggleDate = useCallback(
    (sitterId: string, date: string): Promise<void> => {
      if (!isReady)
        return Promise.reject(new Error("Availability is still loading."));
      if (!isValidIsoDate(date) || date < todayIso())
        return Promise.reject(new Error("Choose a current or future date."));
      const operation = queueRef.current.then(async () => {
        const current =
          overridesRef.current[sitterId]?.[date] ?? baseBlocked(sitterId, date);
        const newValue = !(typeof current === "boolean" ? current : current.mode === "closed");
        const sitterOverrides = { ...(overridesRef.current[sitterId] ?? {}) };
        if (newValue === baseBlocked(sitterId, date))
          delete sitterOverrides[date];
        else sitterOverrides[date] = newValue;
        const next = { ...overridesRef.current, [sitterId]: sitterOverrides };
        if (isBackendConfigured) {
          if (sitterId !== CURRENT_SITTER_ID) throw new Error("Only your calendar can be changed.");
          await apiRequest(`/v1/me/sitter/availability/${date}`, {
            method: "PUT", body: JSON.stringify({ closed: sitterOverrides[date] ?? null }),
          });
        } else {
          await AsyncStorage.setItem(overrideKey, JSON.stringify(next));
        }
        overridesRef.current = next;
        setError(null);
        setRevision((current) => current + 1);
      });
      queueRef.current = operation.then(
        () => undefined,
        () => undefined,
      );
      return operation.catch(() => {
        setError("Availability could not be saved. Please try again.");
        throw new Error("Could not save availability");
      });
    },
    [isReady, baseBlocked, overrideKey],
  );

  const value = useMemo(
    () => ({
      isReady,
      revision,
      error,
      isBlocked,
      isDateClosed,
      isDateOccupied,
      getBookableTimes,
      getRanges,
      getDateAvailability,
      setDateAvailability,
      setDateRanges,
      toggleDate,
      retryLoad,
    }),
    [
      isReady,
      revision,
      error,
      isBlocked,
      isDateClosed,
      isDateOccupied,
      getBookableTimes,
      getRanges,
      getDateAvailability,
      setDateAvailability,
      setDateRanges,
      toggleDate,
      retryLoad,
    ],
  );
  return (
    <AvailabilityContext.Provider value={value}>
      {children}
    </AvailabilityContext.Provider>
  );
}

export function useAvailability() {
  const value = useContext(AvailabilityContext);
  if (!value)
    throw new Error(
      "useAvailability must be used inside AvailabilityProvider.",
    );
  return value;
}
