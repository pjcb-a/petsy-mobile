import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, Platform } from "react-native";

import { datesInRange, localIsoDate, todayIso } from "@/features/availability/dates";
import { apiRequest } from "@/lib/api";
import type { TimeRange } from "@/features/availability/timeSlots";

export type ServerSlot = { start: string; end: string; overnight: boolean };
type ServiceDetails = { price: number; unit: "visit" | "walk" | "night"; durationMinutes?: number };
type SlotResponse = { today: string; service: ServiceDetails;
  availability: { date: string; slots: ServerSlot[]; windows: TimeRange[] }[] };
type SlotState = { key: string; requestId: string; slots: Record<string, ServerSlot[]>;
  windows: Record<string, TimeRange[]>;
  today: string; service?: ServiceDetails; error: string | null };

function calendarDates(month: string, selectedDates: string[]) {
  const [year, number] = month.split("-").map(Number);
  const start = localIsoDate(new Date(year, number - 1, -6, 12));
  const end = localIsoDate(new Date(year, number, 7, 12));
  return [...new Set([...datesInRange(start, end), ...selectedDates])].sort();
}

export function useServerSlots({ sitterId, serviceName, petCount, visibleMonth, selectedDates,
  invalidationKey, enabled }: {
  sitterId: string; serviceName: string; petCount: number; visibleMonth: string;
  selectedDates: string[]; invalidationKey: string; enabled: boolean;
}) {
  const [retryCount, setRetryCount] = useState(0);
  const key = `${sitterId}|${serviceName}|${petCount}|${invalidationKey}|${retryCount}`;
  const dates = useMemo(() => calendarDates(visibleMonth, selectedDates), [visibleMonth, selectedDates]);
  const dateKey = dates.join(",");
  const [state, setState] = useState<SlotState>({ key: "", requestId: "", slots: {},
    windows: {},
    today: todayIso(), error: null });
  const loadFresh = useCallback((requestedDates: string[]) => apiRequest<SlotResponse>("/v1/sitter-slots", {
    method: "POST", body: JSON.stringify({ sitterId, serviceName, dates: requestedDates,
      petCount: Math.max(1, petCount) }),
  }), [sitterId, serviceName, petCount]);

  useEffect(() => {
    if (!enabled) return;
    if (Platform.OS === "web") {
      let wasHidden = document.visibilityState === "hidden";
      const onVisibilityChange = () => {
        if (document.visibilityState === "visible" && wasHidden)
          setRetryCount((count) => count + 1);
        wasHidden = document.visibilityState === "hidden";
      };
      document.addEventListener("visibilitychange", onVisibilityChange);
      return () => document.removeEventListener("visibilitychange", onVisibilityChange);
    }
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && previous !== "active") setRetryCount((count) => count + 1);
      previous = state;
    });
    return () => subscription.remove();
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !serviceName) return;
    const current = state.key === key ? state.slots : {};
    const missing = dates.filter((date) => !(date in current));
    if (!missing.length) return;
    let active = true;
    void loadFresh(missing).then((result) => {
      if (!active) return;
      setState((previous) => ({ key, slots: { ...(previous.key === key ? previous.slots : {}),
        ...Object.fromEntries(result.availability.map((item) => [item.date, item.slots])) },
      windows: { ...(previous.key === key ? previous.windows : {}),
        ...Object.fromEntries(result.availability.map((item) => [item.date, item.windows ?? []])) },
      today: result.today, service: result.service, requestId: `${key}|${dateKey}`, error: null }));
    }).catch((error: unknown) => {
      if (!active) return;
      setState((previous) => ({ key, requestId: `${key}|${dateKey}`,
        slots: previous.key === key ? previous.slots : {},
        windows: previous.key === key ? previous.windows : {},
        today: previous.key === key ? previous.today : todayIso(),
        service: previous.key === key ? previous.service : undefined,
        error: error instanceof Error ? error.message : "Available times could not load." }));
    });
    return () => { active = false; };
    // The cache is read when the requested dates or context changes; response updates must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key, dateKey, loadFresh]);

  const currentSlots = state.key === key ? state.slots : {};
  const requestError = state.key === key && state.requestId === `${key}|${dateKey}` ? state.error : null;
  return {
    slots: currentSlots,
    windows: state.key === key ? state.windows : {},
    service: state.key === key ? state.service : undefined,
    today: state.key === key ? state.today : todayIso(),
    loading: enabled && dates.some((date) => !(date in currentSlots)) && !requestError,
    error: requestError,
    retry: () => setRetryCount((count) => count + 1),
    loadFresh,
  };
}
