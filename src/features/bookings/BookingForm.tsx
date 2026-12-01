import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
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
  type Sitter,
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
import { useServerSlots, type ServerSlot } from "./useServerSlots";
import { isBackendConfigured } from "@/lib/backendConfig";

function followingDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return localIsoDate(new Date(year, month - 1, day + 1, 12));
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
  sitter: Sitter,
  isBlocked: (sitterId: string, date: string) => boolean,
  availableTimes: string[],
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
  else if (input.dates.some((date) => isBlocked(sitter.id, date)))
    errors.dates = "This sitter is unavailable on one or more selected dates.";
  if (input.dates.length && !availableTimes.includes(input.timePreference))
    errors.timePreference = availableTimes.length
      ? "Choose a time within this sitter’s saved availability for every selected date."
      : "No available time fits these dates and this service. Choose other dates.";
  if (input.careNotes.length > 1000)
    errors.careNotes = "Keep care notes under 1,000 characters.";
  return errors;
}

function ErrorText({ message }: { message?: string }) {
  return message ? (
    <Text accessibilityRole="alert" style={styles.errorText}>
      {message}
    </Text>
  ) : null;
}

export function BookingForm({ sitter }: { sitter: Sitter }) {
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
    retryLoad: retryAvailability,
  } = useAvailability();
  const ownerName = owner?.name.trim() ?? "";
  const ownerAddress = owner?.address.trim() ?? "";
  const ownerEmail = owner?.email.trim() ?? "";
  const registeredPets = owner?.pets ?? [];
  const [selectedPetIndices, setSelectedPetIndices] = useState<number[]>([]);
  const activePetIndices = selectedPetIndices.filter((index) => index >= 0 && index < registeredPets.length);
  const selectedPets = registeredPets.filter((_, index) => activePetIndices.includes(index));
  const petCount = selectedPets.length;
  const [serviceName, setServiceName] = useState(
    sitter.services[0]?.name ?? "",
  );
  const selectedService = sitter.services.find((service) => service.name === serviceName);
  const durationMinutes = serviceDurationMinutes(selectedService);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [visibleMonth, setVisibleMonth] = useState(() => `${todayIso().slice(0, 7)}-01`);
  const [firstMonth] = useState(visibleMonth);
  const [monthNavigated, setMonthNavigated] = useState(false);
  const monthCorrected = useRef(false);
  const [timePreference, setTimePreference] = useState("");
  const [timeOpen, setTimeOpen] = useState(false);
  const [careNotes, setCareNotes] = useState("");
  const [introPreferred, setIntroPreferred] = useState(sitter.introAvailable);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const serverSlots = useServerSlots({ sitterId: sitter.id, serviceName,
    petCount: Math.max(1, petCount), visibleMonth, selectedDates,
    invalidationKey: `${availabilityRevision}|${selectedService?.price}|${selectedService?.scheduling?.durationMinutes}` +
      `|${sitter.maxPets}|${sitter.maxPetsPlus}|${sitter.longStayNights}|` +
      bookings.map((booking) => `${booking.id}:${booking.status}`).join("|"),
    enabled: isBackendConfigured && isReady });
  const displayedService = isBackendConfigured ? serverSlots.service : selectedService;
  const serverSlotsLoaded = Object.keys(serverSlots.slots).length > 0;
  const bookingAvailabilityReady = isBackendConfigured
    ? serverSlotsLoaded && !serverSlots.loading && !serverSlots.error : availabilityReady;
  useEffect(() => {
    if (!isBackendConfigured) {
      void retryAvailability();
      void retryLoad();
    }
  }, [retryAvailability, retryLoad]);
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
  const availableTimes = !bookingAvailabilityReady ? [] : isBackendConfigured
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

  const selectedTime = availableTimes.includes(timePreference)
    ? timePreference
    : "";
  const timeLabel = (time: string) => {
    const serverSlot = serverSlots.slots[selectedDates[0]]?.find((slot) => slot.start === time);
    if (isBackendConfigured && serverSlot)
      return formatTimeRange(serverSlot);
    return serviceName === "Overnight care"
      ? formatTimeRange(
          getRanges(sitter.id, selectedDates[0]).find(
            (range) => range.overnight && range.start === time,
          ) ?? { start: time, end: time, overnight: true },
        )
      : formatTimeSlot(time, durationMinutes);
  };

  function clearError(field: Field) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSaveError(null);
  }

  async function handleSave() {
    if (savingRef.current || !profileReady || !isReady || !bookingAvailabilityReady)
      return;
    savingRef.current = true;
    setIsSaving(true);
    const [availabilityLoaded, bookingsLoaded, freshServerResponse] = await Promise.all([
      isBackendConfigured ? Promise.resolve(true) : retryAvailability(),
      retryLoad(),
      isBackendConfigured && selectedDates.length
        ? serverSlots.loadFresh(selectedDates).catch(() => null) : Promise.resolve(null),
    ]);
    if (!availabilityLoaded || !bookingsLoaded ||
      (isBackendConfigured && selectedDates.length > 0 && !freshServerResponse)) {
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
    const freshTimes = isBackendConfigured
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
    const freshOvernightRange = serviceName !== "Overnight care" ? undefined
      : isBackendConfigured
        ? freshSlots[selectedDates[0]]?.find((slot) => slot.start === timePreference)
        : selectedDates[0]
        ? getRanges(sitter.id, selectedDates[0]).find(
            (range) => range.overnight && range.start === timePreference,
          )
        : undefined;
    const pets: BookingPet[] = selectedPets.map(
      ({
        name,
        petType,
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
      petCount,
      pets,
      selectedPetIndices: activePetIndices,
      petDetails: pets
        .map((pet) => `${pet.name}${pet.breed ? ` (${pet.breed})` : ""}`)
        .join(" · "),
      dates: selectedDates,
      timePreference,
      timeEnd: freshOvernightRange?.end,
      timeOvernight: freshOvernightRange?.overnight,
      servicePrice: isBackendConfigured ? freshServerResponse?.service.price : selectedService?.price,
      serviceUnit: isBackendConfigured ? freshServerResponse?.service.unit : selectedService?.unit,
      serviceDurationMinutes: serviceName === "Overnight care" ? undefined
        : isBackendConfigured ? freshServerResponse?.service.durationMinutes : durationMinutes,
      careNotes: careNotes.trim(),
      introPreferred,
    };
    const sameDates = JSON.stringify([...input.dates].sort());
    const samePets = JSON.stringify([...activePetIndices].sort((a, b) => a - b));
    if (freshBookings.some((booking) =>
      (booking.status === "pending" || booking.status === "accepted") &&
      booking.sitterId === input.sitterId &&
      booking.serviceName === input.serviceName &&
      booking.timePreference === input.timePreference &&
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
          : isBlocked(sitterId, date) ||
            !getBookableTimes(sitterId, date, serviceName).length ||
            hasConflict(freshBookings, sitterId, date, crossesDate(timePreference)),
      freshTimes,
      isBackendConfigured ? freshServerResponse?.today : todayIso(),
    );
    setErrors(nextErrors);
    setSaveError(null);
    if (Object.keys(nextErrors).length > 0) {
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
    let bookingId: string;
    try {
      bookingId = (await createBooking(input)).id;
    } catch (error) {
      setSaveError(isBackendConfigured && error instanceof Error
        ? error.message : "Your request could not be recorded. Please try again.");
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
    router.replace({
      pathname: "/bookings/receipt/[id]",
      params: { id: bookingId },
    });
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
          <View style={styles.stepMark}>
            <Text style={styles.stepText}>1</Text>
          </View>
          <Text style={styles.sectionTitle}>What care do you need?</Text>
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
                    setTimePreference("");
                    setSelectedDates([]);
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
          {displayedService ? <Text style={styles.helper}>
            {formatPeso(displayedService.price)} /{displayedService.unit}
            {serviceName !== "Overnight care" ? ` · ${isBackendConfigured
              ? serverSlots.service?.durationMinutes : durationMinutes}-minute appointment` : ""}
          </Text> : null}
          <ErrorText message={errors.serviceName} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Which pets need care?</Text>
          <Text style={styles.helper}>
            Tap each pet to include them. {petCount} of {registeredPets.length} selected.
            {" "}{sitter.maxPetsPlus ? "" : "Up to "}{capacityLabel(sitter)} with {sitter.name.split(" ")[0]}.
          </Text>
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
              return (
                <Pressable
                  key={`${pet.name}-${index}`}
                  accessibilityLabel={`${pet.name || `Pet ${index + 1}`}, ${selected ? "selected" : "not selected"} for this request`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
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
                      {notes ? <Text style={styles.petDetail}>Care instructions: {notes}</Text> : null}
                    </>
                  ) : (
                    <Text style={styles.petDetail}>{pet.petType || "Species not set"}{pet.breed ? ` · ${pet.breed}` : ""}</Text>
                  )}
                </Pressable>
              );
            })
          )}
          <Text style={styles.helper}>Update pet profiles in Settings.</Text>
          <ErrorText message={errors.petCount} />
          <ErrorText message={errors.petDetails} />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}>
            <Text style={styles.stepText}>2</Text>
          </View>
          <Text style={styles.sectionTitle}>When do you need care?</Text>
        </View>
        {isReady && (isBackendConfigured ? serverSlotsLoaded : availabilityReady) ? (
          <BookingDateCalendar
            sitterId={sitter.id}
            serviceName={serviceName}
            initialMonth={isBackendConfigured && !monthNavigated && visibleMonth === firstMonth &&
              serverSlots.today.slice(0, 7) !== firstMonth.slice(0, 7)
              ? `${serverSlots.today.slice(0, 7)}-01` : visibleMonth}
            minimumDate={isBackendConfigured ? serverSlots.today : undefined}
            availabilityLoading={isBackendConfigured && serverSlots.loading}
            onMonthChange={isBackendConfigured ? (month) => {
              setVisibleMonth(month);
              setMonthNavigated(true);
            } : undefined}
            maxDates={serviceName === "Overnight care" ? Math.min(60, sitter.longStayNights) : 60}
            bookings={isBackendConfigured ? [] : bookings}
            isDateOccupied={isBackendConfigured ? () => false : isDateOccupied}
            isBlocked={(sitterId, date) =>
              isBackendConfigured
                ? !serverSlots.slots[date]?.length
                : isBlocked(sitterId, date) ||
                  !getBookableTimes(sitterId, date, serviceName).some(
                    (time) => !hasConflict(bookings, sitterId, date, crossesDate(time)),
                  )
            }
            selectedDates={selectedDates}
            onChange={(dates) => {
              setSelectedDates(dates);
              setTimeOpen(false);
              const nextTimes = isBackendConfigured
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
              setTimePreference((current) =>
                nextTimes.includes(current) ? current : "",
              );
              setErrors((current) => ({
                ...current,
                dates: undefined,
                timePreference: undefined,
              }));
              setSaveError(null);
            }}
          />
        ) : storageError || (isBackendConfigured ? serverSlots.error : availabilityError) ? (
          <Text style={styles.helper}>
            The sitter calendar could not load. Use the retry options below.
          </Text>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
        {isBackendConfigured && serverSlots.loading && serverSlotsLoaded ? (
          <Text style={styles.helper}>Checking current availability…</Text>
        ) : null}
        <ErrorText message={errors.dates} />
        <View style={styles.field}>
          <Text style={styles.label}>Preferred time</Text>
          {selectedDates.length === 0 ? (
            <Text style={styles.helper}>
              Choose care dates to see the sitter&apos;s available times.
            </Text>
          ) : isBackendConfigured && serverSlots.loading ? (
            <Text style={styles.helper}>Checking available times…</Text>
          ) : isBackendConfigured && serverSlots.error ? (
            <Text style={styles.helper}>Available times could not load. Retry availability below.</Text>
          ) : availableTimes.length === 0 ? (
            <Text style={styles.helper}>
              No available time fits all selected dates. Choose other dates or
              another service.
            </Text>
          ) : (
            <>
              <Pressable
                accessibilityLabel="Choose an available time"
                accessibilityRole="button"
                accessibilityState={{ expanded: timeOpen }}
                onPress={() => setTimeOpen(!timeOpen)}
                style={styles.select}
              >
                <Text style={styles.selectText}>
                  {selectedTime
                    ? timeLabel(selectedTime)
                    : "Choose an available time"}
                </Text>
                <Ionicons
                  name={timeOpen ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={colors.textMuted}
                />
              </Pressable>
              {timeOpen ? (
                <View style={styles.options}>
                  {availableTimes.map((time) => (
                    <Pressable
                      key={time}
                      accessibilityRole="button"
                      onPress={() => {
                        setTimePreference(time);
                        setTimeOpen(false);
                        clearError("timePreference");
                      }}
                      style={styles.option}
                    >
                      <Text style={styles.optionText}>{timeLabel(time)}</Text>
                      {selectedTime === time ? (
                        <Ionicons
                          name="checkmark"
                          size={18}
                          color={colors.primary}
                        />
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {selectedDates.length > 1 && selectedTime ? (
                <Text style={styles.helper}>This time applies to every selected date.</Text>
              ) : null}
            </>
          )}
          <ErrorText message={errors.timePreference} />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}>
            <Text style={styles.stepText}>3</Text>
          </View>
          <Text style={styles.sectionTitle}>Anything else to share?</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>
            Notes <Text style={styles.optional}>(optional)</Text>
          </Text>
          <TextInput
            accessibilityLabel="Care notes"
            multiline
            onChangeText={(value) => {
              setCareNotes(value);
              clearError("careNotes");
            }}
            placeholder="Daily routine, feeding, medication, or other needs"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, styles.multiLineInput]}
            textAlignVertical="top"
            value={careNotes}
          />
          <ErrorText message={errors.careNotes} />
        </View>
        {sitter.introAvailable && (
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
      </View>

      <View style={styles.saveSection}>
        <View style={styles.localNote}>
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
        </View>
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
        {(isBackendConfigured ? serverSlots.error : availabilityError) && (
          <View style={styles.storageError}>
            <ErrorText message={isBackendConfigured ? serverSlots.error ?? undefined : availabilityError ?? undefined} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (isBackendConfigured) serverSlots.retry();
                else void retryAvailability();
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
          disabled={!profileReady || !isReady || !bookingAvailabilityReady || isSaving}
          onPress={() => {
            void handleSave();
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl, marginTop: spacing.xl },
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
});
