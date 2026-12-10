import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAvailability } from "@/features/availability/AvailabilityStore";
import {
  isValidIsoDate,
  localIsoDate,
  readableDate,
  todayIso,
} from "@/features/availability/dates";
import {
  formatTimeRange,
  formatTimeSlot,
  formatClock,
  isValidTimeSlot,
  minuteOf,
  type TimeRange,
} from "@/features/availability/timeSlots";
import {
  useBookings,
  type BookingInput,
  type BookingPet,
} from "@/features/bookings/BookingStore";
import { hasBookingDateConflict } from "@/features/bookings/bookingDates";
import {
  hasCompletePetProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { isValidEmail } from "@/features/profiles/email";
import { petAgeRange } from "@/features/profiles/petAge";
import { combinedPetNotes } from "@/features/profiles/petNotes";
import {
  capacityLabel,
  exceedsKnownCapacity,
  formatPeso,
  serviceDurationMinutes,
  type CareBookingSitter,
} from "@/features/sitters/model";
import {
  colors,
  fontFamily,
  fontSize,
  layout,
  radius,
  spacing,
} from "@/styles/global";

import { BookingDateCalendar } from "./BookingDateCalendar";
import { useServerSlots, useServerStayOptions, type ServerSlot } from "./useServerSlots";
import { isBackendConfigured } from "@/lib/backendConfig";
import { useCatalogEstimate, useEstimatePets, previewCatalogEstimate, saveCatalogEstimate,
  pricingReviewKey } from "./useCatalogEstimate";
import type { EstimateInput, EstimateResult } from "./useCatalogEstimate";
import type { PublicAddOn, PublicCatalogService } from "@/features/sitters/PublicProviderCatalog";
import { advertisedPriceText, type SizePolicy } from "@/features/sitterWorkspace/catalogTypes";
import { isValidWeightKg, petSizeCategoryForWeight } from "@/features/profiles/petWeight";

function catalogPetSize(petType: string | null | undefined, weightKg: number | null | undefined,
  sizeCategory: string | null | undefined,
  policies: SizePolicy[]): string | null {
  const policy = policies.find((item) => item.active && item.petType === petType);
  if (sizeCategory) return policy?.bands.some((band) => band.label === sizeCategory) ? sizeCategory : null;
  if (!isValidWeightKg(weightKg)) return null;
  return policy?.bands.find((band) => (band.minInclusive ? weightKg >= band.minKg : weightKg > band.minKg) &&
    (band.maxKg === null || (band.maxInclusive ? weightKg <= band.maxKg : weightKg < band.maxKg)))?.label ?? null;
}

function followingDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + 1, 12));
}

function timesInWindow(window: { start: string; end: string }): string[] {
  const times: string[] = [];
  for (let minute = minuteOf(window.start); minute <= minuteOf(window.end); minute += 30)
    times.push(`${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`);
  if (times.at(-1) !== window.end) times.push(window.end);
  return times;
}

function timeFromMinute(value: number): string {
  const minute = Math.min(1410, Math.max(0, Math.round(value / 30) * 30));
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function clockTimeFromMinute(value: number): string {
  const minute = Math.min(1439, Math.max(0, Math.round(value)));
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function nearestAvailableTime(times: string[], preferredMinute: number): string {
  return times.reduce<string | null>((best, time) =>
    best === null || Math.abs(minuteOf(time) - preferredMinute) < Math.abs(minuteOf(best) - preferredMinute)
      ? time : best, null) ?? "";
}

function formatDuration(minutes: number): string {
  if (minutes >= 60 && minutes % 30 === 0) {
    const hours = minutes / 60;
    return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  }
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

type Field =
  | "ownerName"
  | "ownerAddress"
  | "ownerContact"
  | "serviceName"
  | "petCount"
  | "petDetails"
  | "dates"
  | "timePreference"
  | "careNotes";
type FormErrors = Partial<Record<Field, string>>;

function commonAvailableTimes(
  dates: string[],
  sitterId: string,
  serviceName: string,
  getBookableTimes: (
    sitterId: string,
    date: string,
    serviceName: string,
  ) => string[],
  getRanges: (sitterId: string, date: string) => TimeRange[],
): string[] {
  const common = dates.reduce<string[]>((common, date, index) => {
    const times = getBookableTimes(sitterId, date, serviceName);
    return index === 0
      ? [...times].sort()
      : common.filter((time) => times.includes(time));
  }, []);
  if (serviceName !== "Overnight care" || dates.length < 2) return common;
  return common.filter((time) => {
    const first = getRanges(sitterId, dates[0]).find(
      (range) => range.overnight && range.start === time,
    );
    return (
      first &&
      dates.every((date) =>
        getRanges(sitterId, date).some(
          (range) =>
            range.overnight && range.start === time && range.end === first.end,
        ),
      )
    );
  });
}

function commonServerTimes(dates: string[], slots: Record<string, ServerSlot[]>, overnight: boolean): string[] {
  if (!dates.length) return [];
  return (slots[dates[0]] ?? []).filter((slot) => dates.every((date) =>
    (slots[date] ?? []).some((candidate) => candidate.start === slot.start &&
      (!overnight || candidate.end === slot.end)))).map((slot) => slot.start);
}

function validate(
  input: BookingInput,
  sitter: CareBookingSitter,
  isBlocked: (sitterId: string, date: string) => boolean,
  availableTimes: string[],
  availableTimesByDate: Record<string, string[]>,
  minimumDate = todayIso(),
): FormErrors {
  const errors: FormErrors = {};
  if (input.ownerName.length < 2 || input.ownerName.length > 80)
    errors.ownerName = "Enter your name (2–80 characters).";
  if (
    !input.ownerAddress ||
    input.ownerAddress.length < 5 ||
    input.ownerAddress.length > 200
  )
    errors.ownerAddress = "Enter the address (5–200 characters).";
  if (!isValidEmail(input.ownerContact))
    errors.ownerContact = "Add a valid email in Settings.";
  if (!sitter.services.some((service) => service.name === input.serviceName))
    errors.serviceName = "Choose a care service.";
  if (input.petCount < 1 || input.petCount !== input.pets.length)
    errors.petCount = "Select at least one registered pet for this request.";
  else if (exceedsKnownCapacity(sitter, input.petCount)) {
    errors.petCount = `This sitter can care for up to ${sitter.maxPets} ${sitter.maxPets === 1 ? "pet" : "pets"} at a time.`;
  }
  if (input.pets.some((pet) => !hasCompletePetProfile(pet)))
    errors.petDetails = "Complete the selected pet profiles in Settings.";
  if (input.dates.length === 0) errors.dates = "Choose at least one care date.";
  else if (
    input.dates.some((date) => !isValidIsoDate(date) || date < minimumDate)
  )
    errors.dates = "Choose today or future dates.";
  else if (new Set(input.dates).size !== input.dates.length)
    errors.dates = "Choose each care date only once.";
  else if (input.dates.length > 60)
    errors.dates = "Choose up to 60 care dates.";
  else if (
    input.serviceName === "Overnight care" &&
    input.dates.length > sitter.longStayNights
  )
    errors.dates = `This sitter offers up to ${sitter.longStayNights} nights.`;
  else if (sitter.providerClassification !== "organization") {
    const unavailableDates = input.dates.filter((date) => isBlocked(sitter.id, date));
    if (unavailableDates.length) {
      const dates = unavailableDates.slice(0, 3).map(readableDate).join(", ");
      const remaining = unavailableDates.length - 3;
      errors.dates = `The sitter is unavailable on ${dates}${remaining > 0 ? ` and ${remaining} more date${remaining === 1 ? "" : "s"}` : ""}. Remove those dates or choose other days.`;
    }
  }
  if (input.dates.length && (input.timePreferences
    ? input.dates.some((date) => sitter.providerClassification === "organization"
      ? !isValidTimeSlot(input.timePreferences?.[date] ?? "")
      : !availableTimesByDate[date]?.includes(input.timePreferences![date]))
    : sitter.providerClassification === "organization"
      ? !isValidTimeSlot(input.timePreference)
      : !availableTimes.includes(input.timePreference)))
    errors.timePreference = sitter.providerClassification === "organization"
      ? "Choose a preferred time for each requested date."
      : "Choose an available time for every selected care date.";
  if (input.careNotes.length > 1000)
    errors.careNotes = "Keep care notes under 1,000 characters.";
  return errors;
}

function ErrorText({ message, prominent = false }: { message?: string; prominent?: boolean }) {
  if (!message) return null;
  if (prominent) return (
    <View accessibilityRole="alert" style={styles.dateErrorNotice}>
      <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
      <Text style={styles.dateErrorText}>{message}</Text>
    </View>
  );
  return message ? (
    <Text accessibilityRole="alert" style={styles.errorText}>
      {message}
    </Text>
  ) : null;
}

function TimeSelector({ label, times, selected, open, onToggle, onSelect,
  format }: { label: string; times: string[]; selected: string; open: boolean;
  onToggle: () => void; onSelect: (time: string) => void;
  format: (time: string) => string }) {
  if (!times.length) return <Text style={styles.helper}>No valid timeframes are available for this date.</Text>;
  return <>
    <Pressable accessibilityLabel={label} accessibilityRole="button"
      accessibilityState={{ expanded: open }} onPress={onToggle} style={styles.select}>
      <Text style={styles.selectText}>{selected ? format(selected) : "Choose an available time"}</Text>
      <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
    </Pressable>
    {open ? <ScrollView style={styles.timeOptions} nestedScrollEnabled keyboardShouldPersistTaps="handled">
      {times.map((time) => <Pressable key={time} accessibilityRole="button"
        accessibilityLabel={`${label}: ${format(time)}`}
        accessibilityState={{ selected: selected === time }}
        onPress={() => onSelect(time)} style={styles.option}>
        <Text style={styles.optionText}>{format(time)}</Text>
        {selected === time ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
      </Pressable>)}
    </ScrollView> : null}
  </>;
}

function PreferredTimeSlider({ label, selected, times, onSelect }: {
  label: string;
  selected: string;
  times?: string[];
  onSelect: (time: string) => void;
}) {
  const currentTime = selected || "07:00";
  const [previewTime, setPreviewTime] = useState(currentTime);
  const progress = useSharedValue(minuteOf(currentTime) / 1439);
  const trackWidth = useSharedValue(0);
  const lastPreviewMinute = useSharedValue(minuteOf(currentTime));
  const timesKey = times?.join(",") ?? "";
  const hasTimeConstraints = times !== undefined;
  const availableTimes = useMemo(() => timesKey ? timesKey.split(",") : [], [timesKey]);
  const availableMinutes = useMemo(() => availableTimes.map(minuteOf), [availableTimes]);

  useEffect(() => {
    // Reanimated shared values intentionally synchronize the thumb with external selections.
    progress.value = withTiming(minuteOf(currentTime) / 1439, { duration: 120 });
    lastPreviewMinute.value = minuteOf(currentTime);
    // Sync the live readout when the selected date or service changes externally.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreviewTime(currentTime);
  }, [currentTime, lastPreviewMinute, progress]);

  const updatePreview = useCallback((minute: number) => setPreviewTime(clockTimeFromMinute(minute)), []);

  const commitMinute = useCallback((minute: number) => {
    const snapped = timeFromMinute(minute);
    const selectedTime = hasTimeConstraints ? nearestAvailableTime(availableTimes, minuteOf(snapped)) : snapped;
    if (!selectedTime) return;
    // Animate the thumb to the committed half-hour after the UI-thread drag completes.
    // eslint-disable-next-line react-hooks/immutability
    progress.value = withTiming(minuteOf(selectedTime) / 1439, { duration: 120 });
    // Reanimated worklet threshold state is intentionally shared across render cycles.
    // eslint-disable-next-line react-hooks/immutability
    lastPreviewMinute.value = minuteOf(selectedTime);
    setPreviewTime(selectedTime);
    onSelect(selectedTime);
  }, [availableTimes, hasTimeConstraints, lastPreviewMinute, onSelect, progress]);

  const panGesture = useMemo(() => Gesture.Pan()
    .enabled(!hasTimeConstraints || availableMinutes.length > 0)
    .activeOffsetX([-6, 6])
    .failOffsetY([-10, 10])
    .onUpdate((event) => {
      "worklet";
      const usableWidth = Math.max(trackWidth.value - 20, 1);
      // Reanimated shared values keep thumb animation off the React render path.
      // eslint-disable-next-line react-hooks/immutability
      progress.value = Math.min(1, Math.max(0, (event.x - 10) / usableWidth));
      const snapped = Math.min(1410, Math.max(0, Math.round((progress.value * 1439) / 30) * 30));
      let nearest = snapped;
      if (hasTimeConstraints && availableMinutes.length > 0) {
        nearest = availableMinutes[0];
        for (let index = 1; index < availableMinutes.length; index += 1) {
          if (Math.abs(availableMinutes[index] - snapped) < Math.abs(nearest - snapped)) nearest = availableMinutes[index];
        }
      }
      if (nearest !== lastPreviewMinute.value) {
        // Reanimated worklet threshold state avoids per-frame React updates.
        // eslint-disable-next-line react-hooks/immutability
        lastPreviewMinute.value = nearest;
        scheduleOnRN(updatePreview, nearest);
      }
    })
    .onEnd(() => {
      "worklet";
      const snapped = Math.min(1410, Math.max(0, Math.round((progress.value * 1439) / 30) * 30));
      let nearest = snapped;
      if (hasTimeConstraints && availableMinutes.length > 0) {
        nearest = availableMinutes[0];
        for (let index = 1; index < availableMinutes.length; index += 1) {
          if (Math.abs(availableMinutes[index] - snapped) < Math.abs(nearest - snapped)) nearest = availableMinutes[index];
        }
      }
      scheduleOnRN(commitMinute, nearest);
    }),
  [availableMinutes, commitMinute, hasTimeConstraints, lastPreviewMinute, progress, trackWidth, updatePreview]);
  const tapGesture = useMemo(() => Gesture.Tap()
    .enabled(!hasTimeConstraints || availableMinutes.length > 0)
    .onEnd((event) => {
      "worklet";
      const usableWidth = Math.max(trackWidth.value - 20, 1);
      const rawProgress = Math.min(1, Math.max(0, (event.x - 10) / usableWidth));
      const snapped = Math.min(1410, Math.max(0, Math.round((rawProgress * 1439) / 30) * 30));
      let nearest = snapped;
      if (hasTimeConstraints && availableMinutes.length > 0) {
        nearest = availableMinutes[0];
        for (let index = 1; index < availableMinutes.length; index += 1) {
          if (Math.abs(availableMinutes[index] - snapped) < Math.abs(nearest - snapped)) nearest = availableMinutes[index];
        }
      }
      scheduleOnRN(commitMinute, nearest);
    }), [availableMinutes, commitMinute, hasTimeConstraints, trackWidth]);
  const sliderGesture = useMemo(() => Gesture.Race(panGesture, tapGesture), [panGesture, tapGesture]);
  const activeTrackStyle = useAnimatedStyle(() => ({
    width: Math.max(0, (trackWidth.value - 20) * progress.value),
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(0, (trackWidth.value - 20) * progress.value) }],
  }));

  return <View style={styles.timeSlider}>
    <View style={styles.timeSliderHeading}>
      <Text style={[styles.label, styles.timeSliderTitle]}>{label}</Text>
      <Text style={styles.timeSliderValue}>{formatClock(previewTime)}</Text>
    </View>
    <GestureDetector gesture={sliderGesture}>
      <Animated.View collapsable={false} accessibilityRole="adjustable"
        accessibilityLabel={label} accessibilityValue={{ min: 0, max: 1439, now: minuteOf(previewTime), text: formatClock(previewTime) }}
        onLayout={(event) => {
          // Layout measurements stay in shared state to avoid a render during interaction.
          // eslint-disable-next-line react-hooks/immutability
          trackWidth.value = event.nativeEvent.layout.width;
        }}
        style={[styles.timeSliderGesture, times?.length === 0 && styles.timeSliderDisabled]}>
        <View pointerEvents="none" style={styles.timeSliderTrack} />
        <Animated.View pointerEvents="none" style={[styles.timeSliderActiveTrack, activeTrackStyle]} />
        <Animated.View pointerEvents="none" style={[styles.timeSliderThumb, thumbStyle]} />
      </Animated.View>
    </GestureDetector>
  </View>;
}

export function BookingForm({ sitter, initialServiceName, catalogServiceId, catalogService,
  catalogAddOns = [], catalogSizePolicies = [], catalogManagedNames = [] }: { sitter: CareBookingSitter; initialServiceName?: string;
  catalogServiceId?: string; catalogService?: PublicCatalogService;
  catalogAddOns?: PublicAddOn[]; catalogSizePolicies?: SizePolicy[]; catalogManagedNames?: string[] }) {
  const { owner, isReady: profileReady } = useProfiles();
  const {
    bookings,
    isReady,
    error: storageError,
    createBooking,
    retryLoad,
    getCurrentBookings,
  } = useBookings();
  const {
    isReady: availabilityReady,
    revision: availabilityRevision,
    error: availabilityError,
    isBlocked,
    isDateOccupied,
    getBookableTimes,
    getRanges,
    getDateAvailability,
    retryLoad: retryAvailability,
  } = useAvailability();
  const ownerName = owner?.name.trim() ?? "";
  const ownerAddress = owner?.address.trim() ?? "";
  const ownerEmail = owner?.email.trim() ?? "";
  const registeredPets = owner?.pets ?? [];
  const [selectedPetIndices, setSelectedPetIndices] = useState<number[]>([]);
  const activePetIndices = selectedPetIndices
    .filter((index) => index >= 0 && index < registeredPets.length)
    .sort((left, right) => {
      const leftPet = registeredPets[left];
      const rightPet = registeredPets[right];
      if (leftPet.petType !== "Dog" || rightPet.petType !== "Dog") return left - right;
      const sizeOrder = ["Small", "Medium", "Large", "XL/Giant"];
      const rank = (pet: (typeof registeredPets)[number]) => {
        const size = pet.sizeCategory ?? petSizeCategoryForWeight(pet.weightKg);
        return size ? sizeOrder.indexOf(size) : sizeOrder.length;
      };
      return rank(leftPet) - rank(rightPet) || left - right;
    });
  const selectedPets = activePetIndices.map((index) => registeredPets[index]);
  const petCount = selectedPets.length;
  const maxBookingPets = Math.min(sitter.maxPetsPlus ? 2 : sitter.maxPets, 2);
  const [serviceName, setServiceName] = useState(
    initialServiceName ?? sitter.services[0]?.name ?? "",
  );
  const selectedService = sitter.services.find((service) => service.name === serviceName);
  const durationMinutes = serviceDurationMinutes(selectedService);
  const legacyPetPrices = selectedPets.map((pet) => {
    const size = pet.sizeCategory ?? petSizeCategoryForWeight(pet.weightKg);
    if (!selectedService?.additionalPricing) return null;
    const rates = selectedService.additionalPricing;
    const additionalPet = selectedPets.indexOf(pet) > 0;
    if (pet.petType === "Cat") return additionalPet
      ? rates.additionalCatRate ?? null : selectedService.price;
    if (!size) return null;
    if (additionalPet && !rates.additionalDogRates) return null;
    return additionalPet ? rates.additionalDogRates?.[size] ?? null : rates.sizeRates[size];
  });
  const catalogEnabled = Boolean(isBackendConfigured && catalogServiceId && catalogService &&
    serviceName === initialServiceName && serviceName !== "Overnight care");
  const managedWithoutSelection = isBackendConfigured && !catalogEnabled &&
    catalogManagedNames.includes(serviceName);
  const estimatePets = useEstimatePets(catalogEnabled);
  const [addOnQuantities, setAddOnQuantities] = useState<Record<string, number>>({});
  const [selectedProfileAddOns, setSelectedProfileAddOns] = useState<string[]>([]);
  const [selectedOvertimeRates, setSelectedOvertimeRates] = useState<number[]>([]);
  const profileAddOnTotal = (sitter.addOns ?? []).filter((addOn) => selectedProfileAddOns.includes(addOn.name))
    .reduce((total, addOn) => total + addOn.price, 0);
  const applicableAddOns = catalogAddOns.filter((addOn) => addOn.serviceIds.includes(catalogServiceId ?? ""));
  const [serviceOpen, setServiceOpen] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const overtimeTotal = selectedOvertimeRates.reduce((total, index) => {
    const rate = selectedService?.additionalPricing?.overtimeRates[index];
    return total + (rate ? rate.amount * selectedDates.length : 0);
  }, 0);
  const legacyBaseTotal = legacyPetPrices.length && legacyPetPrices.every((price) => price !== null)
    ? legacyPetPrices.reduce<number>((total, price) => total + (price ?? 0), 0) * selectedDates.length : null;
  const legacyPricingLines = selectedService?.additionalPricing ? selectedPets.flatMap((pet, index) => {
    const rates = selectedService.additionalPricing!;
    const size = pet.sizeCategory ?? petSizeCategoryForWeight(pet.weightKg);
    if (pet.petType === "Cat") return [{ label: index > 0 ? `${pet.name} additional-pet rate` : `${pet.name} base rate`,
      amount: (index > 0 ? rates.additionalCatRate ?? 0 : selectedService.price) * selectedDates.length }];
    if (!size) return [];
    if (index > 0) return [{ label: `${pet.name} additional-pet rate (${size})`,
      amount: (rates.additionalDogRates?.[size] ?? 0) * selectedDates.length }];
    const baseRate = rates.sizeRates.Small;
    const sizeRate = (rates.sizeRates[size] - baseRate) * selectedDates.length;
    return [
      { label: `${pet.name} base rate`, amount: baseRate * selectedDates.length },
      ...(sizeRate ? [{ label: `${pet.name} breed-size adjustment (${size})`, amount: sizeRate }] : []),
    ];
  }) : [];
  const [visibleMonth, setVisibleMonth] = useState(() => `${todayIso().slice(0, 7)}-01`);
  const [firstMonth] = useState(visibleMonth);
  const [monthNavigated, setMonthNavigated] = useState(false);
  const monthCorrected = useRef(false);
  const [timePreference, setTimePreference] = useState("07:00");
  const [checkOutTime, setCheckOutTime] = useState("");
  const [timePreferences, setTimePreferences] = useState<Record<string, string>>({});
  const [bulkTime, setBulkTime] = useState("");
  const [scheduleMode, setScheduleMode] = useState<"same" | "individual">("same");
  const [schedulingFlexibility, setSchedulingFlexibility] = useState<"specific" | "flexible">("specific");
  const [schedulingInstructions, setSchedulingInstructions] = useState("");
  const organizationRequests = sitter.providerClassification === "organization";
  const individualTimes = scheduleMode === "individual" && selectedDates.length > 1;
  const [openTimeField, setOpenTimeField] = useState<string | null>(null);
  const [careNotes, setCareNotes] = useState("");
  const [introPreferred, setIntroPreferred] = useState(sitter.introAvailable);
  const petRows = activePetIndices.map((index) => estimatePets.pets.find((pet) => pet.position === index));
  const durationOption = catalogService?.durationOptions.find((option) =>
    (option.unit === "minute" ? option.value : option.unit === "hour" ? option.value * 60 : -1)
      === durationMinutes);
  const estimateInput: EstimateInput | null = catalogEnabled && catalogServiceId &&
    selectedDates.length && petRows.length && petRows.every(Boolean) &&
    (!catalogService?.durationOptions.length || durationOption) ? {
      providerId: sitter.id.slice("sitter-".length), serviceId: catalogServiceId,
      petIds: petRows.map((row) => row!.id), dates: selectedDates,
      duration: durationOption ?? null,
      visitsPerDate: (catalogService?.durationPrices.find((price) =>
        price.duration.value === durationOption?.value && price.duration.unit === durationOption.unit)
        ?.advertisedBasis ?? catalogService?.advertisedBasis)?.includes("visit") ? 1 : null,
      addOns: applicableAddOns.filter((addOn) => (addOnQuantities[addOn.id] ?? 0) > 0)
        .map((addOn) => ({ id: addOn.id, quantity: addOn.kind === "overtime" ? 1 : addOnQuantities[addOn.id],
          petIds: petRows.map((row) => row!.id), billableMinutes:
            addOn.kind === "overtime" ? (addOnQuantities[addOn.id] ?? 0) * 60 : null })),
    } : null;
  const estimate = useCatalogEstimate(estimateInput);
  const estimateInputKey = estimateInput ? JSON.stringify(estimateInput) : "";
  const [changedPricing, setChangedPricing] = useState<{
    inputKey: string; result: EstimateResult; confirmed: boolean } | null>(null);
  const currentChange = changedPricing?.inputKey === estimateInputKey ? changedPricing : null;
  const displayedEstimate = currentChange?.result ?? estimate.result;
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const savingRef = useRef(false);
  const selectionKey = JSON.stringify({ sitterId: sitter.id, serviceName, selectedPetIndices,
    selectedDates, timePreference, checkOutTime, timePreferences, scheduleMode, careNotes,
    introPreferred, addOnQuantities, selectedOvertimeRates, selectedProfileAddOns });
  const selectionKeyRef = useRef(selectionKey);
  useEffect(() => { selectionKeyRef.current = selectionKey; }, [selectionKey]);
  const serverSlots = useServerSlots({ sitterId: sitter.id, serviceName,
    petCount: Math.max(1, petCount), visibleMonth, selectedDates,
    invalidationKey: `${availabilityRevision}|${selectedService?.price}|${selectedService?.scheduling?.durationMinutes}` +
      `|${JSON.stringify(selectedService?.scheduling?.overnightAvailability ?? null)}` +
      `|${sitter.maxPets}|${sitter.maxPetsPlus}|${sitter.longStayNights}|` +
      bookings.map((booking) => `${booking.id}:${booking.status}`).join("|"),
    enabled: isBackendConfigured && isReady && !organizationRequests });
  const serverStay = useServerStayOptions({ sitterId: sitter.id, petCount,
    selectedDates, invalidationKey: `${availabilityRevision}|${selectedService?.price}|` +
      `${JSON.stringify(selectedService?.scheduling?.overnightAvailability ?? null)}|` +
      bookings.map((booking) => `${booking.id}:${booking.status}`).join("|"),
    enabled: isBackendConfigured && isReady && serviceName === "Overnight care" && !organizationRequests });
  const localStayOptions = useMemo(() => {
    if (organizationRequests || isBackendConfigured || serviceName !== "Overnight care" || !selectedDates.length ||
      selectedDates.some((date, index) => index > 0 && followingDate(selectedDates[index - 1]) !== date))
      return [] as { checkIn: string; checkOut: string }[];
    const config = selectedService?.scheduling?.overnightAvailability;
    const checkIns = getBookableTimes(sitter.id, selectedDates[0], "Overnight care");
    const checkOuts = config ? timesInWindow(config.checkOut)
      : getRanges(sitter.id, selectedDates[0]).filter((range) => range.overnight).map((range) => range.end);
    if (getDateAvailability(sitter.id, followingDate(selectedDates.at(-1)!)).mode === "closed" ||
      selectedDates.some((date) => !getBookableTimes(sitter.id, date, "Overnight care").length ||
      isDateOccupied(sitter.id, date) || isDateOccupied(sitter.id, followingDate(date)) ||
      hasBookingDateConflict(bookings, sitter.id, date, true))) return [];
    return checkIns.flatMap((checkIn) => checkOuts.filter((checkOut) => config ||
      selectedDates.every((date) => getRanges(sitter.id, date).some((range) =>
        range.overnight && range.start === checkIn && range.end === checkOut)))
      .map((checkOut) => ({ checkIn, checkOut })));
  // Availability overrides live in refs; the revision invalidates this derived list.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationRequests, serviceName, selectedDates, selectedService, sitter.id, bookings, availabilityRevision,
    getBookableTimes, getRanges, getDateAvailability, isDateOccupied]);
  const stayOptions = isBackendConfigured ? serverStay.options : localStayOptions;
  const stayLoading = isBackendConfigured && serverStay.loading;
  const stayError = isBackendConfigured ? serverStay.error : null;
  const displayedService = isBackendConfigured ? serverSlots.service : selectedService;
  const serverSlotsLoaded = Object.keys(serverSlots.slots).length > 0;
  const bookingAvailabilityReady = organizationRequests ? isReady : isBackendConfigured
    ? serverSlotsLoaded && !serverSlots.loading && !serverSlots.error : availabilityReady;
  useEffect(() => {
    if (!isBackendConfigured) {
      if (!organizationRequests) void retryAvailability();
      void retryLoad();
    }
  }, [organizationRequests, retryAvailability, retryLoad]);
  useEffect(() => {
    if (!isBackendConfigured || monthCorrected.current || monthNavigated ||
      !serverSlotsLoaded || serverSlots.loading) return;
    const serverMonth = `${serverSlots.today.slice(0, 7)}-01`;
    if (firstMonth === serverMonth) {
      monthCorrected.current = true;
      return;
    }
    const timer = setTimeout(() => {
      monthCorrected.current = true;
      setVisibleMonth(serverMonth);
    }, 0);
    return () => clearTimeout(timer);
  }, [firstMonth, monthNavigated, serverSlots.today, serverSlots.loading, serverSlotsLoaded]);
  const crossesDate = (time: string) =>
    serviceName === "Overnight care" || minuteOf(time) + durationMinutes > 1440;
  const hasConflict = (records: typeof bookings, sitterId: string, date: string, crosses: boolean) =>
    isDateOccupied(sitterId, date) ||
    (crosses && isDateOccupied(sitterId, followingDate(date))) ||
    hasBookingDateConflict(records, sitterId, date, crosses);
  const organizationTimes = useMemo(() => timesInWindow({ start: "00:00", end: "23:30" }), []);
  const availableTimes = !bookingAvailabilityReady ? [] : organizationRequests ? organizationTimes : isBackendConfigured
    ? commonServerTimes(selectedDates, serverSlots.slots, serviceName === "Overnight care")
    : commonAvailableTimes(
        selectedDates,
        sitter.id,
        serviceName,
        getBookableTimes,
        getRanges,
      ).filter((time) =>
        selectedDates.every(
          (date) =>
            !hasConflict(
              bookings,
              sitter.id,
              date,
              crossesDate(time),
            ),
        ),
      );

  const selectedTime = organizationRequests ? timePreference : availableTimes.includes(timePreference)
    ? timePreference
    : "";
  const dateTimes = (date: string, slots = serverSlots.slots, records = bookings) =>
    organizationRequests ? organizationTimes : isBackendConfigured ? (slots[date] ?? []).map((slot) => slot.start)
      : isBlocked(sitter.id, date) ? [] : getBookableTimes(sitter.id, date, serviceName).filter((time) =>
        !hasConflict(records, sitter.id, date, crossesDate(time)));
  const availableTimesByDate = Object.fromEntries(selectedDates.map((date) => [date, dateTimes(date)]));
  const bulkFrames: Record<string, { date: string; start: string; end?: string }> = {};
  for (const [date, times] of Object.entries(organizationRequests ? {} : availableTimesByDate)) for (const start of times) {
    const end = serviceName === "Overnight care" ? isBackendConfigured
      ? serverSlots.slots[date]?.find((slot) => slot.start === start)?.end
      : getRanges(sitter.id, date).find((range) => range.overnight && range.start === start)?.end
      : undefined;
    bulkFrames[serviceName === "Overnight care" ? `${start}|${end}` : start] = { date, start, end };
  }
  const bulkTimes = Object.keys(bulkFrames).sort();
  const selectedForDate = (date: string) => scheduleMode === "same"
    ? selectedTime : organizationRequests ? timePreferences[date] ?? ""
    : availableTimesByDate[date]?.includes(timePreferences[date]) ? timePreferences[date] : "";
  const scheduleValid = bookingAvailabilityReady && selectedDates.length > 0 && (organizationRequests
    ? (serviceName === "Overnight care"
      ? isValidTimeSlot(timePreference) && organizationTimes.includes(checkOutTime) &&
        selectedDates.every((date, index) => index === 0 || followingDate(selectedDates[index - 1]) === date)
      : individualTimes
        ? selectedDates.every((date) => isValidTimeSlot(timePreferences[date] ?? ""))
        : isValidTimeSlot(timePreference))
    :
    (serviceName === "Overnight care"
      ? !stayLoading && !stayError && stayOptions.some((option) =>
        option.checkIn === timePreference && option.checkOut === checkOutTime)
      : selectedDates.every((date) => Boolean(selectedForDate(date)) &&
        availableTimesByDate[date]?.includes(selectedForDate(date)))));
  useEffect(() => {
    if (!bookingAvailabilityReady || serviceName === "Overnight care") return;
    const timer = setTimeout(() => {
      setTimePreference((current) => organizationRequests || availableTimes.includes(current)
        ? current : nearestAvailableTime(availableTimes, minuteOf(current || "07:00")));
      setBulkTime((current) => bulkTimes.includes(current) ? current : "");
      setTimePreferences((current) => {
        const valid = Object.fromEntries(selectedDates.filter((date) => organizationRequests
          ? isValidTimeSlot(current[date] ?? "") : dateTimes(date).includes(current[date]))
          .map((date) => [date, current[date]]));
        return JSON.stringify(valid) === JSON.stringify(current) ? current : valid;
      });
    }, 0);
    return () => clearTimeout(timer);
    // Reconcile saved selections only after the current service and availability have loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingAvailabilityReady, serviceName, selectedDates, serverSlots.slots, bookings]);
  useEffect(() => {
    if (organizationRequests || serviceName !== "Overnight care" || stayLoading) return;
    const timer = setTimeout(() => {
      const checkInTimes = [...new Set(stayOptions.map((option) => option.checkIn))];
      setTimePreference((current) => checkInTimes.includes(current)
        ? current : nearestAvailableTime(checkInTimes, minuteOf(current || "07:00")));
      setCheckOutTime((current) => stayOptions.some((option) => option.checkOut === current)
        ? current : "");
    }, 0);
    return () => clearTimeout(timer);
  }, [organizationRequests, serviceName, stayLoading, stayOptions]);
  const timeLabel = (date: string, time: string) => {
    const serverSlot = serverSlots.slots[date]?.find((slot) => slot.start === time);
    if (isBackendConfigured && serverSlot)
      return formatTimeRange(serverSlot);
    return serviceName === "Overnight care"
      ? formatTimeRange(
          getRanges(sitter.id, date).find(
            (range) => range.overnight && range.start === time,
          ) ?? { start: time, end: time, overnight: true },
        )
      : formatTimeSlot(time, durationMinutes);
  };
  const availableHours = (date: string) => {
    const windows = isBackendConfigured ? serverSlots.windows[date] ?? [] : getRanges(sitter.id, date);
    return windows.length ? windows.map(formatTimeRange).join(" · ") : "No available hours";
  };

  function clearError(field: Field) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSaveError(null);
  }

  async function handleSave() {
    if (savingRef.current || !profileReady || !isReady || !bookingAvailabilityReady ||
        managedWithoutSelection)
      return;
    savingRef.current = true;
    setIsSaving(true);
    const submittedSelection = selectionKey;
    const [availabilityLoaded, bookingsLoaded, freshServerResponse] = await Promise.all([
      isBackendConfigured || organizationRequests ? Promise.resolve(true) : retryAvailability(),
      retryLoad(),
      isBackendConfigured && selectedDates.length
        && !organizationRequests
        ? (serviceName === "Overnight care"
          ? serverStay.loadFresh(selectedDates) : serverSlots.loadFresh(selectedDates))
          .catch(() => null) : Promise.resolve(null),
    ]);
    if (selectionKeyRef.current !== submittedSelection) {
      setSaveError("Your schedule changed while availability was refreshing. Review it and try again.");
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
    if (!availabilityLoaded || !bookingsLoaded ||
      (isBackendConfigured && !organizationRequests && selectedDates.length > 0 && !freshServerResponse)) {
      setSaveError(
        "Current availability or bookings could not be refreshed. Try again.",
      );
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
    const freshBookings = getCurrentBookings();
    const freshSlots: Record<string, ServerSlot[]> = Object.fromEntries((freshServerResponse?.availability ?? [])
      .map((item) => [item.date, item.slots]));
    const freshStayOptions = isBackendConfigured
      ? freshServerResponse?.stay?.options ?? [] : localStayOptions;
    const freshTimes = organizationRequests ? organizationTimes : serviceName === "Overnight care"
      ? [...new Set(freshStayOptions.map((option) => option.checkIn))]
      : isBackendConfigured
      ? commonServerTimes(selectedDates, freshSlots, serviceName === "Overnight care")
      : commonAvailableTimes(
      selectedDates,
      sitter.id,
      serviceName,
      getBookableTimes,
      getRanges,
    ).filter((time) =>
      selectedDates.every(
        (date) =>
          !hasConflict(
            freshBookings,
            sitter.id,
            date,
            crossesDate(time),
          ),
      ),
    );
    const freshTimesByDate = Object.fromEntries(selectedDates.map((date) =>
      [date, organizationRequests ? organizationTimes : serviceName === "Overnight care" ? freshTimes : dateTimes(date, freshSlots, freshBookings)]));
    const chosenTimes = individualTimes && serviceName !== "Overnight care" ? Object.fromEntries(selectedDates.map((date) =>
      [date, organizationRequests ? timePreferences[date] ?? ""
        : freshTimesByDate[date]?.includes(timePreferences[date]) ? timePreferences[date] : ""])) : undefined;
    const primaryTime = serviceName !== "Overnight care" && (organizationRequests ? individualTimes : scheduleMode === "individual")
      ? chosenTimes?.[selectedDates[0]] ?? timePreferences[selectedDates[0]] ?? ""
      : timePreference;
    const freshOvernightRange = serviceName !== "Overnight care" ? undefined
      : { end: checkOutTime, overnight: true };
    const pets: BookingPet[] = selectedPets.map(
      ({
        name,
        petType,
        sizeCategory,
        gender,
        birthday,
        ageRange,
        breed,
        temperament,
        details,
        careNeeds,
      }) => ({
        name,
        petType,
        sizeCategory,
        gender,
        birthday,
        ageRange,
        breed,
        temperament,
        details,
        careNeeds,
      }),
    );
    const input: BookingInput = {
      sitterId: sitter.id,
      sitterName: sitter.name,
      ownerName,
      ownerAddress,
      ownerContact: ownerEmail,
      serviceName,
      ...(catalogServiceId && serviceName === initialServiceName ? { catalogServiceId } : {}),
      petCount,
      pets,
      selectedPetIndices: activePetIndices,
      petDetails: pets
        .map((pet) => `${pet.name}${pet.breed ? ` (${pet.breed})` : ""}`)
        .join(" · "),
      dates: selectedDates,
      timePreference: primaryTime,
      ...(serviceName === "Overnight care" ? { overnightStay: true, checkOutTime } : {}),
      ...(chosenTimes ? { timePreferences: chosenTimes } : {}),
      ...(organizationRequests ? { schedulingFlexibility, schedulingInstructions: schedulingInstructions.trim() } : {}),
      timeEnd: freshOvernightRange?.end,
      timeOvernight: freshOvernightRange?.overnight,
      servicePrice: isBackendConfigured ? freshServerResponse?.service.price : selectedService?.price,
      serviceUnit: isBackendConfigured ? freshServerResponse?.service.unit : selectedService?.unit,
      serviceDurationMinutes: serviceName === "Overnight care" ? undefined
        : isBackendConfigured ? freshServerResponse?.service.durationMinutes : durationMinutes,
      careNotes: [careNotes.trim(), ...selectedProfileAddOns.map((name) => {
        const addOn = sitter.addOns?.find((item) => item.name === name);
        return addOn ? `Requested add-on: ${name} (${formatPeso(addOn.price)})` : "";
      }), ...selectedOvertimeRates.map((index) => {
        const rate = selectedService?.additionalPricing?.overtimeRates[index];
        return rate ? `Requested overtime: ${rate.label} (${formatPeso(rate.amount)} / ${rate.unit})` : "";
      })].filter(Boolean).join("\n"),
      introPreferred,
    };
    const sameDates = JSON.stringify([...input.dates].sort());
    const samePets = JSON.stringify([...activePetIndices].sort((a, b) => a - b));
    if (freshBookings.some((booking) =>
      (booking.status === "pending" || booking.status === "accepted") &&
      booking.sitterId === input.sitterId &&
      booking.serviceName === input.serviceName &&
      booking.timePreference === input.timePreference &&
      booking.checkOutTime === input.checkOutTime &&
      JSON.stringify(booking.timePreferences ?? {}) === JSON.stringify(input.timePreferences ?? {}) &&
      JSON.stringify([...booking.dates].sort()) === sameDates &&
      JSON.stringify([...(booking.selectedPetIndices ?? [])].sort((a, b) => a - b)) === samePets
    )) {
      setSaveError("You already sent this request. Check your bookings before trying again.");
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
    const nextErrors = validate(
      input,
      sitter,
      (sitterId, date) =>
        isBackendConfigured
          ? !freshSlots[date]?.length
          : (serviceName !== "Overnight care" && isBlocked(sitterId, date)) ||
            !getBookableTimes(sitterId, date, serviceName).length ||
            hasConflict(freshBookings, sitterId, date, crossesDate(chosenTimes?.[date] ?? primaryTime)),
      freshTimes,
      freshTimesByDate,
      isBackendConfigured ? freshServerResponse?.today : todayIso(),
    );
    if (serviceName === "Overnight care") {
      if (selectedDates.some((date, index) => index > 0 && followingDate(selectedDates[index - 1]) !== date))
        nextErrors.dates = "Choose consecutive nights for one stay.";
      if (organizationRequests && !organizationTimes.includes(checkOutTime))
        nextErrors.timePreference = "Choose a preferred check-out time.";
      else if (!organizationRequests && !freshStayOptions.some((option) => option.checkIn === primaryTime &&
        option.checkOut === checkOutTime))
        nextErrors.timePreference = "Choose an available check-in and check-out for the whole stay.";
    }
    setErrors(nextErrors);
    setSaveError(null);
    if (Object.keys(nextErrors).length > 0) {
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
    try {
      if (catalogEnabled) {
        if (!estimateInput || displayedEstimate?.status !== "estimate" ||
            currentChange && !currentChange.confirmed)
          throw new Error("Review the current price estimate before requesting care.");
        const freshPreview = await previewCatalogEstimate(estimateInput);
        if (pricingReviewKey(freshPreview) !== pricingReviewKey(displayedEstimate)) {
          setChangedPricing({ inputKey: estimateInputKey, result: freshPreview, confirmed: false });
          throw new Error("Provider pricing changed. Review the updated breakdown before requesting care.");
        }
        const savedEstimate = await saveCatalogEstimate(estimateInput);
        if (pricingReviewKey(savedEstimate) !== pricingReviewKey(displayedEstimate)) {
          setChangedPricing({ inputKey: estimateInputKey, result: savedEstimate, confirmed: false });
          throw new Error("Provider pricing changed. Review the updated breakdown before requesting care.");
        }
        if (savedEstimate.status !== "estimate" || !savedEstimate.estimateId)
          throw new Error(savedEstimate.reason ?? "The price estimate needs review.");
        if (selectionKeyRef.current !== submittedSelection)
          throw new Error("Your booking details changed. Review the estimate and try again.");
        input.estimateId = savedEstimate.estimateId;
      }
      await createBooking(input);
    } catch (error) {
      setSaveError(isBackendConfigured && error instanceof Error
        ? error.message : "Your request could not be recorded. Please try again.");
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
    savingRef.current = false;
    setIsSaving(false);
    setRequestSubmitted(true);
  }

  return (
    <View style={styles.form}>
      {!profileReady ? <ActivityIndicator color={colors.primary} /> : null}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your details</Text>
        <View style={styles.field}>
          <Text style={styles.label}>Your name</Text>
          <View style={styles.readOnlyValue}>
            <Text style={styles.readOnlyText}>{ownerName || "Not set"}</Text>
          </View>
          <ErrorText message={errors.ownerName} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Address</Text>
          <View style={styles.readOnlyValue}>
            <Text style={styles.readOnlyText}>{ownerAddress || "Not set"}</Text>
          </View>
          <ErrorText message={errors.ownerAddress} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <View style={styles.readOnlyValue}>
            <Text style={styles.readOnlyText}>{ownerEmail || "Not set"}</Text>
          </View>
          <ErrorText message={errors.ownerContact} />
        </View>
        <Text style={styles.helper}>
          These details come from your profile and are included with the
          request.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/settings")}
          style={styles.settingsLink}
        >
          <Text style={styles.settingsLinkText}>
            Edit your profile in Settings
          </Text>
        </Pressable>
      </View>
      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}><Text style={styles.stepText}>1</Text></View>
          <Text style={styles.sectionTitle}>Select your pets</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Which pets need care?</Text>
          {registeredPets.length === 0 ? (
            <Text style={styles.helper}>
              No pets are registered. Add a pet in Settings before requesting
              care.
            </Text>
          ) : (
            registeredPets.map((pet, index) => {
              const ageRange = petAgeRange(pet);
              const notes = combinedPetNotes(pet);
              const selected = activePetIndices.includes(index);
              const size = catalogPetSize(pet.petType, pet.weightKg, pet.sizeCategory, catalogSizePolicies);
              return (
                <Pressable
                  key={`${pet.name}-${index}`}
                  accessibilityLabel={`${pet.name || `Pet ${index + 1}`}, ${selected ? "selected" : "not selected"} for this request`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    if (!selected && selectedPets.length >= maxBookingPets) {
                      const message = !sitter.maxPetsPlus && selectedPets.length >= sitter.maxPets
                        ? `This sitter can care for up to ${capacityLabel(sitter)}.`
                        : "Only one additional pet can be added to this request.";
                      setErrors((current) => ({ ...current, petCount: message }));
                      return;
                    }
                    setSelectedPetIndices((current) => selected
                      ? current.filter((item) => item !== index)
                      : [...current, index].sort((a, b) => a - b));
                    clearError("petCount");
                    clearError("petDetails");
                  }}
                  style={[styles.petCard, selected && styles.petCardSelected]}
                >
                  <View style={styles.petHeader}>
                    {pet.imageUri ? (
                      <Image
                        accessibilityLabel={`${pet.name} photo`}
                        source={{ uri: pet.imageUri }}
                        style={styles.petImage}
                      />
                    ) : (
                      <Ionicons
                        name="paw-outline"
                        size={22}
                        color={colors.primary}
                      />
                    )}
                    <Text style={styles.petName}>
                      {pet.name || `Pet ${index + 1}`}
                    </Text>
                    <Ionicons
                      name={selected ? "checkmark-circle" : "ellipse-outline"}
                      size={24}
                      color={selected ? colors.primary : colors.textMuted}
                      style={styles.petCheck}
                    />
                  </View>
                  {selected ? (
                    <>
                      <Text style={styles.petDetail}>Species: {pet.petType || "Not set"} · Gender: {pet.gender || "Not set"}</Text>
                      {pet.breed ? <Text style={styles.petDetail}>Breed: {pet.breed}</Text> : null}
                      <Text style={styles.petDetail}>{ageRange ? `Age range: ${ageRange}` : "Age not specified"}</Text>
                      {pet.birthday ? <Text style={styles.petDetail}>Date of birth: {readableDate(pet.birthday)}</Text> : null}
                      <Text style={styles.petDetail}>Temperament: {pet.temperament || "Not set"}</Text>
                      <Text style={styles.petDetail}>Size: {size ?? pet.sizeCategory ?? (pet.weightKg == null ? "Not recorded" : `${pet.weightKg} kg`)}</Text>
                      {pet.petType === "Dog" ? <Text style={styles.petDetail}>
                        {activePetIndices.indexOf(index) === 0 ? "Primary dog · base rate" : "Additional dog · additional-pet rate only"}
                      </Text> : null}
                      {catalogService?.sizeFeeMayApply && catalogSizePolicies.some((policy) =>
                        policy.active && policy.petType === pet.petType) && !pet.sizeCategory && !isValidWeightKg(pet.weightKg) ?
                        <Pressable accessibilityRole="button" onPress={(event) => {
                          event.stopPropagation();
                          router.push({ pathname: "/setup-profile", params: { section: "pet", pet: String(index),
                            bookingSitterId: sitter.id, bookingServiceId: catalogServiceId } });
                        }}>
                          <Text style={styles.settingsLinkText}>Add {pet.name}&apos;s size for pricing</Text>
                        </Pressable> : null}
                      {notes ? <Text style={styles.petDetail}>Care instructions: {notes}</Text> : null}
                    </>
                  ) : (
                    <Text style={styles.petDetail}>{pet.petType || "Species not set"}{pet.breed ? ` · ${pet.breed}` : ""}</Text>
                  )}
                </Pressable>
              );
            })
          )}
          <ErrorText message={errors.petCount} />
          <ErrorText message={errors.petDetails} />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}>
            <Text style={styles.stepText}>2</Text>
          </View>
          <Text style={styles.sectionTitle}>Provider and service</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Care service</Text>
          <Pressable
            accessibilityLabel="Choose a care service"
            accessibilityRole="button"
            accessibilityState={{ expanded: serviceOpen }}
            onPress={() => setServiceOpen(!serviceOpen)}
            style={styles.select}
          >
            <Text style={styles.selectText}>
              {serviceName || "Choose a service"}
            </Text>
            <Ionicons
              name={serviceOpen ? "chevron-up" : "chevron-down"}
              size={18}
              color={colors.textMuted}
            />
          </Pressable>
          {serviceOpen && (
            <View style={styles.options}>
              {sitter.services.map((service) => (
                <Pressable
                  key={service.name}
                  accessibilityRole="button"
                  onPress={() => {
                    setServiceName(service.name);
                    setSelectedOvertimeRates([]);
                    setAddOnQuantities({});
                    setOpenTimeField(null);
                    setServiceOpen(false);
                    clearError("serviceName");
                  }}
                  style={styles.option}
                >
                  <Text style={styles.optionText}>{service.name}</Text>
                  {serviceName === service.name && (
                    <Ionicons
                      name="checkmark"
                      size={18}
                      color={colors.primary}
                    />
                  )}
                </Pressable>
              ))}
            </View>
          )}
          {displayedService && !catalogEnabled && !managedWithoutSelection ? <Text style={styles.helper}>
            {formatPeso(displayedService.price)} /{displayedService.unit}
          </Text> : null}
          {!catalogEnabled && selectedService?.additionalPricing ? <View style={styles.field}>
            {selectedPets.map((pet, index) => {
              const size = pet.sizeCategory ?? petSizeCategoryForWeight(pet.weightKg);
              const rates = selectedService.additionalPricing!;
              const additionalPetRate = pet.petType === "Cat"
                ? rates.additionalCatRate : size ? rates.additionalDogRates?.[size] : undefined;
              return <Text key={`${pet.name}-${index}`} style={styles.helper}>
                {pet.name}: {index > 0
                  ? `Additional pet${pet.petType === "Cat" ? "" : size ? ` (${size})` : ""} · ${additionalPetRate == null ? "rate needs sitter confirmation" : formatPeso(additionalPetRate)}`
                  : pet.petType === "Cat" ? `Cat · ${formatPeso(selectedService.price)}`
                    : size ? `${size} size · ${formatPeso(rates.sizeRates[size])}`
                      : "Add weight or size in the pet profile to calculate the size-based rate."}
              </Text>;
            })}
            {selectedPets.length > 1 && !selectedService.additionalPricing.additionalDogRates && selectedPets.some((pet) => pet.petType !== "Cat") ?
              <Text style={styles.helper}>Additional-dog pricing is not configured; confirm the extra-pet rate with the sitter.</Text> : null}
          </View> : null}
          {catalogEnabled && catalogService ? <Text style={styles.helper}>
            Current advertised rate: {advertisedPriceText(catalogService.advertisedPrice)}
            {catalogService.advertisedBasis ? ` / ${catalogService.advertisedBasis.join(" + ")}` : ""}
          </Text> : null}
          {managedWithoutSelection ? <Text style={styles.helper}>
            Choose this service from the provider&apos;s current catalog to review its effective pricing.
          </Text> : null}
          <ErrorText message={errors.serviceName} />
        </View>
      </View>
      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}><Text style={styles.stepText}>3</Text></View>
          <Text style={styles.sectionTitle}>Service options</Text>
        </View>
        {serviceName ? <Text style={styles.helper}>Standard duration: {serviceName === "Overnight care"
          ? "Overnight stay" : formatDuration(isBackendConfigured
            ? serverSlots.service?.durationMinutes ?? durationMinutes : durationMinutes)}</Text> : null}
        {!catalogEnabled ? selectedService?.additionalPricing?.overtimeRates.map((rate, index) => {
          const selected = selectedOvertimeRates.includes(index);
          return <Pressable key={`${rate.label}-${index}`} accessibilityRole="switch"
            accessibilityState={{ checked: selected }} onPress={() => setSelectedOvertimeRates(selected ? [] : [index])} style={styles.additionToggle}>
            <Ionicons name={selected ? "checkbox" : "square-outline"} size={21} color={colors.primary} />
            <View style={styles.additionCopy}><Text style={styles.introTitle}>{rate.label}</Text><Text style={styles.helper}>{formatPeso(rate.amount)}{rate.unit === "hour" ? " / hour" : ""}</Text></View>
          </Pressable>;
        }) : null}
        {applicableAddOns.filter((addOn) => addOn.kind === "overtime").map((addOn) => {
          const quantity = addOnQuantities[addOn.id] ?? 0;
          const selectable = addOn.advertisedPrice?.method === "fixed" &&
            addOn.advertisedBasis?.includes("hour") && !addOn.coverageRestriction;
          return <View key={addOn.id} style={styles.field}>
            <Text style={styles.label}>{addOn.name}</Text>
            <Text style={styles.helper}>{selectable ? `${advertisedPriceText(addOn.advertisedPrice)} / hour` : "Provider confirmation required."}</Text>
            {selectable ? <Pressable accessibilityRole="switch" accessibilityState={{ checked: quantity > 0 }}
              onPress={() => setAddOnQuantities((current) => {
                const next = { ...current };
                if (quantity) next[addOn.id] = 0;
                else {
                  applicableAddOns.filter((item) => item.kind === "overtime").forEach((item) => { next[item.id] = 0; });
                  next[addOn.id] = 1;
                }
                return next;
              })}
              style={styles.additionToggle}>
              <Ionicons name={quantity > 0 ? "checkbox" : "square-outline"} size={21} color={colors.primary} />
              <Text style={styles.optionText}>{quantity ? "Remove overtime" : "Add 1 hour of overtime"}</Text>
            </Pressable> : null}
          </View>;
        })}
        {!selectedService?.additionalPricing?.overtimeRates.length && !applicableAddOns.some((addOn) => addOn.kind === "overtime") ?
          <Text style={styles.helper}>No overtime options are configured for this service.</Text> : null}
      </View>
      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}>
            <Text style={styles.stepText}>4</Text>
          </View>
          <Text style={styles.sectionTitle}>Select add-ons</Text>
        </View>
        <View style={styles.field}>
          {!catalogEnabled ? (sitter.addOns?.length ? sitter.addOns.map((addOn) => {
            const selected = selectedProfileAddOns.includes(addOn.name);
            return <Pressable key={addOn.name} accessibilityRole="switch"
              accessibilityLabel={`${addOn.name}, ${formatPeso(addOn.price)}`}
              accessibilityState={{ checked: selected }}
              onPress={() => setSelectedProfileAddOns((current) => selected
                ? current.filter((name) => name !== addOn.name) : [...current, addOn.name])}
              style={styles.additionToggle}>
              <Ionicons name={selected ? "checkbox" : "square-outline"} size={21} color={colors.primary} />
              <View style={styles.additionCopy}>
                <Text style={styles.introTitle}>{addOn.name}</Text>
                {addOn.description ? <Text style={styles.helper}>{addOn.description}</Text> : null}
                <Text style={styles.helper}>{formatPeso(addOn.price)}</Text>
              </View>
            </Pressable>;
          }) : <Text style={styles.helper}>No add-ons are configured for this sitter.</Text>) : null}
        </View>
        {sitter.introAvailable && !sitter.addOns?.some((addOn) => addOn.name === "Meet & Greet") &&
          !applicableAddOns.some((addOn) => addOn.name === "Meet & Greet") && (
          <Pressable
            accessibilityLabel="I would like a meet-and-greet first"
            accessibilityRole="switch"
            accessibilityState={{ checked: introPreferred }}
            onPress={() => setIntroPreferred((preferred) => !preferred)}
            style={styles.introRow}
          >
            <Ionicons
              name={introPreferred ? "checkbox" : "square-outline"}
              size={24}
              color={colors.primary}
            />
            <View style={styles.introCopy}>
              <Text style={styles.introTitle}>Meet-and-greet first</Text>
              <Text style={styles.helper}>
                A chance to talk through routines and see how your pets get
                along.
              </Text>
            </View>
          </Pressable>
        )}
        {catalogEnabled ? <View style={styles.field}>
          <Text style={styles.label}>Optional add-ons</Text>
          {!applicableAddOns.some((addOn) => addOn.kind !== "overtime") ? <Text style={styles.helper}>No add-ons are available for this service.</Text> : null}
          {applicableAddOns.filter((addOn) => addOn.kind !== "overtime").map((addOn) => {
            const selectable = addOn.advertisedPrice?.method === "fixed" &&
              !addOn.advertisedBasis?.includes("hour") && !addOn.coverageRestriction;
            const quantity = addOnQuantities[addOn.id] ?? 0;
            const minimum = Math.max(1, addOn.quantityLimit?.min ?? 1);
            const maximum = addOn.quantityLimit?.max ?? 1;
            return <View key={addOn.id} style={styles.field}>
              <Text style={styles.label}>{addOn.name}</Text>
              <Text style={styles.helper}>{selectable
                ? `Optional · ${advertisedPriceText(addOn.advertisedPrice)}${addOn.advertisedBasis ? ` / ${addOn.advertisedBasis.join(" + ")}` : ""}`
                : "Requires provider confirmation; unavailable for automatic estimate."}</Text>
              {addOn.coverageRestriction ? <Text style={styles.helper}>Coverage: {addOn.coverageRestriction}</Text> : null}
              {selectable ? <View style={styles.options}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${quantity ? "Remove" : "Add"} ${addOn.name}`}
                  onPress={() => setAddOnQuantities((current) => ({ ...current,
                    [addOn.id]: quantity ? 0 : minimum }))}
                  style={styles.additionToggle}>
                  <Ionicons name={quantity ? "checkbox" : "square-outline"} size={21} color={colors.primary} />
                  <Text style={styles.optionText}>{quantity ? "Remove" : "Add"} {addOn.name}</Text>
                </Pressable>
                {quantity > 0 && maximum > minimum ? <View style={styles.option}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${addOn.name} quantity`}
                    disabled={quantity <= minimum} onPress={() => setAddOnQuantities((current) => ({
                      ...current, [addOn.id]: quantity - 1 }))}>
                    <Text style={styles.optionText}>−</Text>
                  </Pressable>
                  <Text style={styles.optionText}>{addOn.kind === "overtime" ? `Hours ${quantity}` : `Quantity ${quantity}`}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${addOn.name} quantity`}
                    disabled={quantity >= maximum} onPress={() => setAddOnQuantities((current) => ({
                      ...current, [addOn.id]: quantity + 1 }))}>
                    <Text style={styles.optionText}>+</Text>
                  </Pressable>
                </View> : null}
              </View> : null}
            </View>;
          })}
        </View> : null}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}><Text style={styles.stepText}>5</Text></View>
          <Text style={styles.sectionTitle}>Care notes</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Notes <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput accessibilityLabel="Care notes" multiline
            onChangeText={(value) => { setCareNotes(value); clearError("careNotes"); }}
            placeholder="Daily routine, feeding, medication, or other needs"
            placeholderTextColor={colors.textMuted} style={[styles.input, styles.multiLineInput]}
            textAlignVertical="top" value={careNotes} />
          <ErrorText message={errors.careNotes} />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}>
            <Text style={styles.stepText}>6</Text>
          </View>
          <Text style={styles.sectionTitle}>Schedule and duration</Text>
        </View>
        {isReady && (organizationRequests || (isBackendConfigured ? serverSlotsLoaded : availabilityReady)) ? (
          <BookingDateCalendar
            sitterId={sitter.id}
            serviceName={serviceName}
            initialMonth={isBackendConfigured && !monthNavigated && visibleMonth === firstMonth &&
              serverSlots.today.slice(0, 7) !== firstMonth.slice(0, 7)
              ? `${serverSlots.today.slice(0, 7)}-01` : visibleMonth}
            minimumDate={isBackendConfigured ? serverSlots.today : undefined}
            availabilityLoading={isBackendConfigured && serverSlots.loading}
            requestMode={organizationRequests}
            onMonthChange={isBackendConfigured ? (month) => {
              setVisibleMonth(month);
              setMonthNavigated(true);
            } : undefined}
            maxDates={serviceName === "Overnight care" ? Math.min(60, sitter.longStayNights) : 60}
            bookings={isBackendConfigured ? [] : bookings}
            isDateOccupied={isBackendConfigured ? () => false : isDateOccupied}
            isBlocked={(sitterId, date) => organizationRequests ? false :
              isBackendConfigured
                ? !serverSlots.slots[date]?.length
                : (serviceName !== "Overnight care" && isBlocked(sitterId, date)) ||
                  !getBookableTimes(sitterId, date, serviceName).some(
                    (time) => !hasConflict(bookings, sitterId, date, crossesDate(time)),
                  )
            }
            selectedDates={selectedDates}
            onChange={(dates) => {
              setTimePreferences((current) => {
                const retained = Object.fromEntries(dates.filter((date) => current[date] &&
                  dateTimes(date).includes(current[date])).map((date) => [date, current[date]]));
                if (timePreference) for (const date of selectedDates) {
                  if (dates.includes(date) && !retained[date] && dateTimes(date).includes(timePreference))
                    retained[date] = timePreference;
                }
                return retained;
              });
              setSelectedDates(dates);
              setOpenTimeField(null);
              const nextTimes = organizationRequests ? organizationTimes : isBackendConfigured
                ? commonServerTimes(dates, serverSlots.slots, serviceName === "Overnight care")
                : commonAvailableTimes(
                dates,
                sitter.id,
                serviceName,
                getBookableTimes,
                getRanges,
              ).filter((time) =>
                dates.every(
                  (date) =>
                    !hasConflict(
                      bookings,
                      sitter.id,
                      date,
                      crossesDate(time),
                    ),
                ),
              );
              if (organizationRequests && individualTimes && dates.length < 2) {
                setScheduleMode("same");
                setTimePreference((current) => timePreferences[dates[0]] || current);
              } else {
                setTimePreference((current) => organizationRequests || serviceName === "Overnight care" ||
                  nextTimes.includes(current) ? current : "");
              }
              setErrors((current) => ({
                ...current,
                dates: undefined,
                timePreference: undefined,
              }));
              setSaveError(null);
            }}
          />
        ) : storageError || (!organizationRequests && (isBackendConfigured ? serverSlots.error : availabilityError)) ? (
          <Text style={styles.helper}>
            {organizationRequests ? "Booking details could not load. Use the retry option below."
              : "The sitter calendar could not load. Use the retry options below."}
          </Text>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
        {!organizationRequests && isBackendConfigured && serverSlots.loading && serverSlotsLoaded ? (
          <Text style={styles.helper}>Checking current availability…</Text>
        ) : null}
        <ErrorText message={errors.dates} prominent />
        <View style={styles.field}>
          {selectedDates.length === 0 ? (
            <Text style={styles.helper}>
              {organizationRequests ? "Choose care dates, then select your preferred times."
                : "Choose care dates to see the sitter's available times."}
            </Text>
          ) : organizationRequests ? (
            <>
              {serviceName === "Overnight care" ? <>
                <Text style={styles.helper}>Preferred check-in and check-out times · subject to provider confirmation.</Text>
                <Text style={styles.helper}>Check-in · {readableDate(selectedDates[0])}</Text>
                <PreferredTimeSlider label="Preferred check-in time" selected={timePreference}
                  onSelect={(time) => { setTimePreference(time); clearError("timePreference"); }} />
                <Text style={styles.helper}>Check-out · {readableDate(followingDate(selectedDates.at(-1)!))}</Text>
                <TimeSelector label="Preferred check-out time" times={organizationTimes}
                  selected={checkOutTime} open={openTimeField === "checkout"}
                  onToggle={() => setOpenTimeField(openTimeField === "checkout" ? null : "checkout")}
                  onSelect={(time) => { setCheckOutTime(time); setOpenTimeField(null); clearError("timePreference"); }} format={formatClock} />
              </> : <>
                {selectedDates.length > 1 ? <View style={styles.modeRow}>
                  {(["same", "individual"] as const).map((mode) => <Pressable key={mode}
                    accessibilityRole="button" accessibilityState={{ selected: scheduleMode === mode }}
                    onPress={() => { setScheduleMode(mode); setOpenTimeField(null); clearError("timePreference"); }}
                    style={[styles.modeButton, scheduleMode === mode && styles.modeButtonSelected]}>
                    <Text style={styles.modeText}>{mode === "same" ? "Same time" : "Set per date"}</Text>
                  </Pressable>)}
                </View> : null}
                {individualTimes ? selectedDates.map((date) => <View key={date} style={styles.field}>
                  <Text style={styles.label}>{readableDate(date)}</Text>
                  <PreferredTimeSlider label={`Preferred time for ${readableDate(date)}`}
                    selected={timePreferences[date] ?? ""}
                    onSelect={(time) => { setTimePreferences((current) => ({ ...current, [date]: time })); clearError("timePreference"); }} />
                </View>) : <PreferredTimeSlider label="Preferred time" selected={timePreference}
                  onSelect={(time) => { setTimePreference(time); clearError("timePreference"); }} />}
              </>}
              <Text style={styles.label}>Scheduling flexibility</Text>
              <View style={styles.modeRow}>{(["specific", "flexible"] as const).map((option) => <Pressable key={option}
                accessibilityRole="button" accessibilityState={{ selected: schedulingFlexibility === option }}
                onPress={() => setSchedulingFlexibility(option)} style={[styles.modeButton, schedulingFlexibility === option && styles.modeButtonSelected]}>
                <Text style={styles.modeText}>{option === "specific" ? "These times preferred" : "I’m flexible"}</Text>
              </Pressable>)}</View>
              <TextInput accessibilityLabel="Scheduling instructions" value={schedulingInstructions}
                onChangeText={setSchedulingInstructions} placeholder="Other scheduling preferences (optional)"
                multiline maxLength={1000} style={[styles.input, styles.multiLineInput]} />
            </>
          ) : isBackendConfigured && serverSlots.loading ? (
            <Text style={styles.helper}>Checking available times…</Text>
          ) : isBackendConfigured && serverSlots.error ? (
            <Text style={styles.helper}>Available times could not load. Retry availability below.</Text>
          ) : serviceName === "Overnight care" ? (
            <>
              <Text style={styles.helper}>Choose consecutive nights. The sitter is reserved from check-in through check-out.</Text>
              {stayLoading ? <Text style={styles.helper}>Checking the complete stay…</Text>
                : stayError ? <Text style={styles.helper}>{stayError}</Text>
                : stayOptions.length === 0 ? <Text style={styles.helper}>
                  No check-in and check-out combination is available for this stay.
                </Text> : <>
                  <Text style={styles.helper}>Check-in · {readableDate(selectedDates[0])}</Text>
                  <PreferredTimeSlider label="Preferred check-in time" selected={timePreference}
                    times={[...new Set(stayOptions.map((option) => option.checkIn))]}
                    onSelect={(time) => {
                      setTimePreference(time);
                      if (!stayOptions.some((option) => option.checkIn === time && option.checkOut === checkOutTime))
                        setCheckOutTime("");
                      clearError("timePreference");
                    }} />
                  <Text style={styles.helper}>Check-out · {readableDate(followingDate(selectedDates.at(-1)!))}</Text>
                  <TimeSelector label="Choose check-out time"
                    times={[...new Set(stayOptions.filter((option) => option.checkIn === timePreference)
                      .map((option) => option.checkOut))]}
                    selected={checkOutTime} open={openTimeField === "checkout"}
                    onToggle={() => setOpenTimeField(openTimeField === "checkout" ? null : "checkout")}
                    onSelect={(time) => {
                      setCheckOutTime(time);
                      setOpenTimeField(null);
                      clearError("timePreference");
                    }} format={formatClock} />
                </>}
            </>
          ) : (
            <>
              {selectedDates.length > 1 ? <View style={styles.modeRow}>
                {(["same", "individual"] as const).map((mode) => <Pressable key={mode}
                  accessibilityRole="button" accessibilityState={{ selected: scheduleMode === mode }}
                  onPress={() => {
                    if (mode === "individual" && scheduleMode === "same" && selectedTime)
                      setTimePreferences((current) => ({ ...Object.fromEntries(selectedDates.map((date) => [date,
                        current[date] ?? (organizationRequests ? selectedTime : nearestAvailableTime(
                          availableTimesByDate[date] ?? [], minuteOf(selectedTime || "07:00"),
                        ))])), ...current }));
                    if (mode === "same" && scheduleMode === "individual") {
                      const first = timePreferences[selectedDates[0]];
                      setTimePreference(first && selectedDates.every((date) => timePreferences[date] === first) &&
                        availableTimes.includes(first) ? first : "");
                    }
                    setScheduleMode(mode);
                    setOpenTimeField(null);
                    clearError("timePreference");
                  }} style={[styles.modeButton, scheduleMode === mode && styles.modeButtonSelected]}>
                  <Text style={styles.modeText}>{mode === "same" ? "Same time" : "Set per date"}</Text>
                </Pressable>)}
              </View> : null}
              {scheduleMode === "individual" && selectedDates.length > 1 ? <>
                <Text style={styles.label}>Apply to compatible dates</Text>
                <Text style={styles.helper}>Choose once to fill every date where that timeframe fits. Adjust any date below.</Text>
                <TimeSelector label="Apply a time to compatible dates" times={bulkTimes}
                  selected={bulkTimes.includes(bulkTime) ? bulkTime : ""} open={openTimeField === "bulk"}
                  onToggle={() => setOpenTimeField(openTimeField === "bulk" ? null : "bulk")}
                  onSelect={(key) => {
                    const frame = bulkFrames[key];
                    setBulkTime(key);
                    setTimePreferences((current) => ({ ...current, ...Object.fromEntries(selectedDates
                      .filter((date) => availableTimesByDate[date]?.includes(frame.start) &&
                        (serviceName !== "Overnight care" || (isBackendConfigured
                          ? serverSlots.slots[date]?.some((slot) => slot.start === frame.start && slot.end === frame.end)
                          : getRanges(sitter.id, date).some((range) => range.overnight &&
                            range.start === frame.start && range.end === frame.end))))
                      .map((date) => [date, frame.start])) }));
                    setOpenTimeField(null);
                    clearError("timePreference");
                  }} format={(key) => timeLabel(bulkFrames[key].date, bulkFrames[key].start)} />
                {selectedDates.map((date) =>
                <View key={date} style={styles.field}>
                  <Text style={styles.label}>{readableDate(date)}</Text>
                  <Text style={styles.helper}>Sitter hours: {availableHours(date)}</Text>
                  <PreferredTimeSlider label={`Preferred time for ${readableDate(date)}`}
                    selected={timePreferences[date] ?? ""}
                    times={availableTimesByDate[date] ?? []}
                    onSelect={(time) => {
                      setTimePreferences((current) => ({ ...current, [date]: time }));
                      clearError("timePreference");
                    }} />
                </View>)}
              </> : <>
                  {selectedDates.length === 1 ? <Text style={styles.helper}>
                    Sitter hours: {availableHours(selectedDates[0])}
                  </Text> : <ScrollView style={styles.hoursList} nestedScrollEnabled>
                    {selectedDates.map((date) => <Text key={date} style={styles.helper}>
                      {readableDate(date)} · {availableHours(date)}
                    </Text>)}
                  </ScrollView>}
                  {selectedDates.length > 1 && availableTimes.length === 0 ? <Text style={styles.helper}>
                    No common timeframe fits every selected date. Choose different times per date.
                  </Text> : <PreferredTimeSlider label="Preferred time" selected={timePreference} times={availableTimes}
                    onSelect={(time) => {
                      if (scheduleMode === "individual")
                        setTimePreferences((current) => ({ ...current, [selectedDates[0]]: time }));
                      else setTimePreference(time);
                      clearError("timePreference");
                    }} />}
                  {selectedDates.length > 1 ? <Text style={styles.helper}>
                    Sitter hours vary by date; the listed time fits every selected date.
                  </Text> : null}
                </>}
            </>
          )}
          <ErrorText message={errors.timePreference} prominent />
        </View>
      </View>

      <View style={styles.saveSection}>
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <View style={styles.stepMark}><Text style={styles.stepText}>7</Text></View>
            <Text style={styles.sectionTitle}>Review pricing and request</Text>
          </View>
          <Text style={styles.helper}>Provider: {sitter.name}</Text>
          <Text style={styles.helper}>Service: {serviceName || "Choose a service"}</Text>
          <Text style={styles.helper}>Pets: {selectedPets.length ? selectedPets.map((pet) => pet.name).join(", ") : "Select a pet above"}</Text>
          <Text style={styles.helper}>Care dates: {selectedDates.length}</Text>
          {serviceName !== "Overnight care" && displayedService ?
            <Text style={styles.helper}>Appointment duration: {isBackendConfigured
              ? formatDuration(serverSlots.service?.durationMinutes ?? durationMinutes)
              : formatDuration(durationMinutes)}</Text> : null}
          {displayedService && !catalogEnabled && !managedWithoutSelection ? <Text style={styles.helper}>
            Listed rate: {formatPeso(displayedService.price)} /{displayedService.unit}
          </Text> : null}
          {!catalogEnabled && selectedDates.length > 0 && legacyBaseTotal !== null ? <View style={styles.field}>
            <Text style={styles.label}>Price breakdown</Text>
            {legacyPricingLines.map((line, index) => <Text key={`${line.label}-${index}`} style={styles.helper}>
              {line.label}: {formatPeso(line.amount)}
            </Text>)}
            {selectedOvertimeRates.map((index) => {
              const rate = selectedService?.additionalPricing?.overtimeRates[index];
              return rate ? <Text key={`${rate.label}-${index}`} style={styles.helper}>
                Overtime · {rate.label} × {selectedDates.length}: {formatPeso(rate.amount * selectedDates.length)}
              </Text> : null;
            })}
            {(sitter.addOns ?? []).filter((addOn) => selectedProfileAddOns.includes(addOn.name)).map((addOn) =>
              <Text key={addOn.name} style={styles.helper}>{addOn.name}: {formatPeso(addOn.price)}</Text>)}
            <Text style={styles.label}>Estimated total: {formatPeso(legacyBaseTotal + overtimeTotal + profileAddOnTotal)}</Text>
          </View> : null}
          {!isBackendConfigured && !catalogEnabled && legacyBaseTotal === null && displayedService && selectedDates.length ? <Text style={styles.helper}>
            On-device demo estimate for {selectedDates.length} {serviceName === "Overnight care" ? selectedDates.length === 1 ? "night" : "nights" : selectedDates.length === 1 ? "appointment" : "appointments"}: {formatPeso(displayedService.price * selectedDates.length)}. This is not a server-validated price.
          </Text> : null}
          {catalogEnabled ? <View style={styles.field}>
            <Text style={styles.label}>Current provider price estimate</Text>
            {catalogService ? <Text style={styles.helper}>Current advertised rate: {catalogService.name} · {advertisedPriceText(catalogService.advertisedPrice)}{catalogService.advertisedBasis ? ` / ${catalogService.advertisedBasis.join(" + ")}` : ""}</Text> : null}
            {catalogService?.additionalPetFee?.state === "configured" ? <Text style={styles.helper}>
              Additional-pet policy is configured but not charged automatically. Multi-pet requests need a complete approved pricing rule before an exact total can be shown.
            </Text> : catalogService?.additionalPetFee?.state === "unconfigured" ? <Text style={styles.helper}>
              Additional-pet fee is not configured; it is not assumed to be zero.
            </Text> : null}
            {currentChange ? <View style={styles.field}>
              <Text accessibilityRole="alert" style={styles.label}>Provider pricing changed while you prepared this request.</Text>
              <Text style={styles.helper}>Review the updated charges below. Your earlier estimate was not submitted.</Text>
              {!currentChange.confirmed && currentChange.result.status === "estimate" ?
                <Pressable accessibilityRole="button" onPress={() => {
                  setChangedPricing({ ...currentChange, confirmed: true }); setSaveError(null);
                }}><Text style={styles.settingsLinkText}>I reviewed the updated pricing</Text></Pressable> : null}
            </View> : null}
            {estimatePets.loading || estimate.loading ? <Text style={styles.helper}>Calculating current rates…</Text> : null}
            {estimatePets.error || estimate.error ? <ErrorText message={estimatePets.error || estimate.error} /> : null}
            {catalogService?.durationOptions.length && !durationOption ?
              <Text style={styles.helper}>This service duration needs provider confirmation.</Text> : null}
            {displayedEstimate?.snapshot.pets.map((pet) => {
              const index = petRows.findIndex((row) => row?.id === pet.id);
              return <Text key={pet.id} style={styles.helper}>
                {selectedPets[index]?.name ?? "Pet"}: {pet.sizeCategory ?? (pet.weightKg === null ? "size not recorded" : `${pet.weightKg} kg`)}{pet.classification ? ` · ${pet.classification}` : ""}
                {pet.sizeSurchargeCentavos !== null ?
                  ` · size fee ${formatPeso(pet.sizeSurchargeCentavos / 100)}` : ""}
              </Text>;
            })}
            {displayedEstimate?.snapshot.lines.map((line, index) => <Text key={`${line.kind}-${line.id}-${index}`}
              style={styles.helper}>
              {line.label} · {formatPeso(line.rateCentavos / 100)} × {line.quantityNumerator / line.quantityDenominator}
              {` ${line.basis.join(" + ")}`} · {formatPeso(line.amountCentavos / 100)}
            </Text>)}
            {displayedEstimate?.status === "estimate" && displayedEstimate.snapshot.totalCentavos !== null ?
              <Text style={styles.label}>Estimated total: {formatPeso(displayedEstimate.snapshot.totalCentavos / 100)}</Text>
              : displayedEstimate ? <Text style={styles.helper}>
                {displayedEstimate.status === "quotation_required" ? "Provider quotation required. "
                  : displayedEstimate.status === "incomplete_configuration" ? "Provider pricing is incomplete. "
                    : "Booking information needs correction. "}
                {displayedEstimate.reason ?? "No exact estimate can be calculated."} No definitive total is available.
              </Text> : null}
            <Text style={styles.helper}>This is an estimate for a new request, not a confirmed booking amount or payment. Current rates are checked again when you submit.</Text>
          </View> : null}
          {serviceName === "Overnight care" && selectedDates.length ? <>
            <Text style={styles.helper}>Check-in: {readableDate(selectedDates[0])} · {timePreference
              ? formatClock(timePreference) : "Choose a time"}</Text>
            <Text style={styles.helper}>Check-out: {readableDate(followingDate(selectedDates.at(-1)!))} · {checkOutTime
              ? formatClock(checkOutTime) : "Choose a time"}</Text>
          </> : selectedDates.length ? <ScrollView style={styles.summaryDates} nestedScrollEnabled>
            {selectedDates.map((date) => <Text key={date} style={styles.helper}>
              {readableDate(date)} · {selectedForDate(date) ? timeLabel(date, selectedForDate(date)) : "Choose a valid time"}
            </Text>)}
          </ScrollView> : null}
        </View>
        {!organizationRequests ? <View style={styles.localNote}>
          <Ionicons
            name="document-text-outline"
            size={20}
            color={colors.primary}
          />
          <Text style={styles.localNoteText}>
            {isBackendConfigured
              ? "Your request will be delivered to the sitter account. Petsy checks for responses while the app is open."
              : "When you request a booking, it will be saved on this device and appear in its sitter workspace. It will not reach another device."}
          </Text>
        </View> : null}
        {storageError && (
          <View style={styles.storageError}>
            <ErrorText message={storageError} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void retryLoad();
              }}
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        )}
        {!organizationRequests && (isBackendConfigured ? serverSlots.error || stayError : availabilityError) && (
          <View style={styles.storageError}>
            <ErrorText message={isBackendConfigured ? serverSlots.error ?? stayError ?? undefined : availabilityError ?? undefined} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (isBackendConfigured) {
                  serverSlots.retry();
                  serverStay.retry();
                } else void retryAvailability();
              }}
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>Retry availability</Text>
            </Pressable>
          </View>
        )}
        {saveError && <ErrorText message={saveError} />}
        <PrimaryButton
          label={isSaving ? "Recording request…" : "Request booking"}
          busy={isSaving}
          disabled={!profileReady || !isReady || !scheduleValid || isSaving || managedWithoutSelection ||
            catalogEnabled && (displayedEstimate?.status !== "estimate" ||
              Boolean(currentChange && !currentChange.confirmed))}
          onPress={() => {
            void handleSave();
          }}
        />
      </View>
      <Modal
        animationType="fade"
        transparent
        visible={requestSubmitted}
        onRequestClose={() => router.replace("/home")}
      >
        <View style={styles.successBackdrop}>
          <View accessibilityViewIsModal style={styles.successDialog}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark" size={30} color={colors.success} />
            </View>
            <Text style={styles.successEyebrow}>BOOKING REQUEST</Text>
            <Text style={styles.successTitle}>Request submitted</Text>
            <Text style={styles.successBody}>
              {isBackendConfigured
                ? `Your request was sent to ${sitter.name}. You can check for updates in My Bookings.`
                : "Your request was saved on this device. Return home to continue exploring Petsy."}
            </Text>
            <PrimaryButton
              label="Return to Home"
              onPress={() => router.replace("/home")}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl, marginTop: spacing.xl },
  successBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    backgroundColor: "rgba(34, 35, 32, 0.48)",
  },
  successDialog: {
    width: "100%",
    maxWidth: 420,
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.modal,
    backgroundColor: colors.surface,
  },
  successIcon: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.successSoft,
  },
  successEyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
  },
  successTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 22,
    textAlign: "center",
  },
  successBody: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: layout.cardPadding,
    gap: spacing.lg,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  stepMark: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: {
    color: colors.textOnSecondary,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.sm,
  },
  sectionTitle: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.lg,
  },
  field: { gap: spacing.sm },
  label: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  optional: { color: colors.textMuted, fontFamily: fontFamily.regular },
  helper: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  readOnlyValue: {
    minHeight: layout.controlHeight,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  readOnlyText: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
  },
  settingsLink: {
    alignSelf: "flex-start",
    minHeight: layout.minimumTouchTarget,
    justifyContent: "center",
  },
  settingsLinkText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  petCard: {
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.background,
    padding: spacing.md,
  },
  petCardSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  petHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  petImage: { width: 40, height: 40, borderRadius: radius.sm },
  petCheck: { marginLeft: "auto" },
  petName: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
  },
  petDetail: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  input: {
    minHeight: layout.controlHeight,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    backgroundColor: colors.background,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
  },
  multiLineInput: { minHeight: 88 },
  select: {
    minHeight: layout.controlHeight,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  selectText: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
  },
  options: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  timeOptions: {
    maxHeight: 224,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
  },
  timeSlider: { gap: spacing.xs },
  timeSliderHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  timeSliderTitle: { flex: 1 },
  timeSliderValue: { color: colors.text, fontFamily: fontFamily.bold, fontSize: fontSize.body },
  timeSliderGesture: { width: "100%", height: 44, justifyContent: "center" },
  timeSliderDisabled: { opacity: 0.45 },
  timeSliderTrack: { position: "absolute", left: 10, right: 10, top: 20, height: 4, borderRadius: radius.pill, backgroundColor: colors.borderStrong },
  timeSliderActiveTrack: { position: "absolute", left: 10, top: 20, height: 4, borderRadius: radius.pill, backgroundColor: colors.primary },
  timeSliderThumb: { position: "absolute", left: 0, top: 12, width: 20, height: 20, borderWidth: 2, borderColor: colors.surface, borderRadius: radius.pill, backgroundColor: colors.primary },
  summaryDates: { maxHeight: 180 },
  hoursList: { maxHeight: 120 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  modeButton: {
    minHeight: layout.minimumTouchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
  },
  modeButtonSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  modeText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: fontSize.sm },
  option: {
    minHeight: layout.minimumTouchTarget,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  optionText: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
  },
  additionToggle: {
    minHeight: layout.minimumTouchTarget,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  additionCopy: { flex: 1, gap: spacing.xs },
  introRow: {
    minHeight: layout.minimumTouchTarget,
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "flex-start",
    paddingVertical: spacing.xs,
  },
  introCopy: { flex: 1, gap: spacing.xs },
  introTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  saveSection: { gap: spacing.md },
  localNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.input,
    padding: spacing.md,
  },
  localNoteText: {
    flex: 1,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  storageError: { gap: spacing.sm },
  retryButton: {
    alignSelf: "flex-start",
    minHeight: layout.minimumTouchTarget,
    justifyContent: "center",
  },
  retryText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
  },
  errorText: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  dateErrorNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.input,
    backgroundColor: colors.errorSoft,
  },
  dateErrorText: {
    flex: 1,
    color: colors.error,
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
});
