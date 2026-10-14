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
  readableDate,
  todayIso,
} from "@/features/availability/dates";
import {
  formatDatedTimeRange,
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

function validate(
  input: BookingInput,
  sitter: Sitter,
  isBlocked: (sitterId: string, date: string) => boolean,
  availableTimes: string[],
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
    errors.petCount = "Add your registered pets in Settings before booking.";
  else if (exceedsKnownCapacity(sitter, input.petCount)) {
    errors.petCount = `This sitter can care for up to ${sitter.maxPets} ${sitter.maxPets === 1 ? "pet" : "pets"} at a time.`;
  }
  if (
    input.pets.length === 0 ||
    input.pets.some((pet) => !hasCompletePetProfile(pet))
  )
    errors.petDetails = "Complete your registered pet profiles in Settings.";
  if (input.dates.length === 0) errors.dates = "Choose at least one care date.";
  else if (
    input.dates.some((date) => !isValidIsoDate(date) || date < todayIso())
  )
    errors.dates = "Choose today or future dates.";
  else if (new Set(input.dates).size !== input.dates.length)
    errors.dates = "Choose each care date only once.";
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
    error: availabilityError,
    isBlocked,
    getBookableTimes,
    getRanges,
    retryLoad: retryAvailability,
  } = useAvailability();
  const ownerName = owner?.name.trim() ?? "";
  const ownerAddress = owner?.address.trim() ?? "";
  const ownerEmail = owner?.email.trim() ?? "";
  const registeredPets = owner?.pets ?? [];
  const petCount = registeredPets.length;
  const [serviceName, setServiceName] = useState(
    sitter.services[0]?.name ?? "",
  );
  const [serviceOpen, setServiceOpen] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [timePreference, setTimePreference] = useState("");
  const [timeOpen, setTimeOpen] = useState(false);
  const [careNotes, setCareNotes] = useState("");
  const [introPreferred, setIntroPreferred] = useState(sitter.introAvailable);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  useEffect(() => {
    void retryAvailability();
    void retryLoad();
  }, [retryAvailability, retryLoad]);
  const crossesDate = (time: string) =>
    serviceName === "Overnight care" || minuteOf(time) + 60 > 1440;
  const availableTimes = availabilityReady
    ? commonAvailableTimes(
        selectedDates,
        sitter.id,
        serviceName,
        getBookableTimes,
        getRanges,
      ).filter((time) =>
        selectedDates.every(
          (date) =>
            !hasBookingDateConflict(
              bookings,
              sitter.id,
              date,
              crossesDate(time),
            ),
        ),
      )
    : [];

  const selectedTime = availableTimes.includes(timePreference)
    ? timePreference
    : "";
  const timeLabel = (time: string) =>
    serviceName === "Overnight care"
      ? formatTimeRange(
          getRanges(sitter.id, selectedDates[0]).find(
            (range) => range.overnight && range.start === time,
          ) ?? { start: time, end: time, overnight: true },
        )
      : formatTimeSlot(time);

  function clearError(field: Field) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSaveError(null);
  }

  async function handleSave() {
    if (savingRef.current || !profileReady || !isReady || !availabilityReady)
      return;
    savingRef.current = true;
    setIsSaving(true);
    const [availabilityLoaded, bookingsLoaded] = await Promise.all([
      retryAvailability(),
      retryLoad(),
    ]);
    if (!availabilityLoaded || !bookingsLoaded) {
      setSaveError(
        "Current availability or bookings could not be refreshed. Try again.",
      );
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
    const freshBookings = getCurrentBookings();
    const freshTimes = commonAvailableTimes(
      selectedDates,
      sitter.id,
      serviceName,
      getBookableTimes,
      getRanges,
    ).filter((time) =>
      selectedDates.every(
        (date) =>
          !hasBookingDateConflict(
            freshBookings,
            sitter.id,
            date,
            crossesDate(time),
          ),
      ),
    );
    const freshOvernightRange =
      serviceName === "Overnight care" && selectedDates[0]
        ? getRanges(sitter.id, selectedDates[0]).find(
            (range) => range.overnight && range.start === timePreference,
          )
        : undefined;
    const pets: BookingPet[] = registeredPets.map(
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
      petDetails: pets
        .map((pet) => `${pet.name}${pet.breed ? ` (${pet.breed})` : ""}`)
        .join(" · "),
      dates: selectedDates,
      timePreference,
      timeEnd: freshOvernightRange?.end,
      timeOvernight: freshOvernightRange?.overnight,
      careNotes: careNotes.trim(),
      introPreferred,
    };
    const nextErrors = validate(
      input,
      sitter,
      (sitterId, date) =>
        isBlocked(sitterId, date) ||
        !getBookableTimes(sitterId, date, serviceName).length ||
        hasBookingDateConflict(
          freshBookings,
          sitterId,
          date,
          crossesDate(timePreference),
        ),
      freshTimes,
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
    } catch {
      setSaveError("Your request could not be recorded. Please try again.");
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
          <ErrorText message={errors.serviceName} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Number of pets</Text>
          <View style={styles.readOnlyValue}>
            <Text style={styles.readOnlyText}>
              {petCount} {petCount === 1 ? "registered pet" : "registered pets"}
            </Text>
          </View>
          <Text style={styles.helper}>
            {sitter.maxPetsPlus ? "" : "Up to "}
            {capacityLabel(sitter)} with {sitter.name.split(" ")[0]}.
            {sitter.maxPetsPlus
              ? " Confirm the exact capacity with the sitter."
              : ""}
          </Text>
          <ErrorText message={errors.petCount} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Your registered pets</Text>
          {registeredPets.length === 0 ? (
            <Text style={styles.helper}>
              No pets are registered. Add a pet in Settings before requesting
              care.
            </Text>
          ) : (
            registeredPets.map((pet, index) => {
              const ageRange = petAgeRange(pet);
              const notes = combinedPetNotes(pet);
              return (
                <View key={`${pet.name}-${index}`} style={styles.petCard}>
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
                  </View>
                  <Text style={styles.petDetail}>
                    Pet type: {pet.petType || "Not set"}
                  </Text>
                  <Text style={styles.petDetail}>
                    Gender: {pet.gender || "Not set"}
                  </Text>
                  {pet.breed ? (
                    <Text style={styles.petDetail}>Breed: {pet.breed}</Text>
                  ) : null}
                  <Text style={styles.petDetail}>
                    {ageRange ? `Age range: ${ageRange}` : "Age not specified"}
                  </Text>
                  {pet.birthday ? (
                    <Text style={styles.petDetail}>
                      Date of birth: {readableDate(pet.birthday)}
                    </Text>
                  ) : null}
                  <Text style={styles.petDetail}>
                    Temperament: {pet.temperament || "Not set"}
                  </Text>
                  {notes ? (
                    <Text style={styles.petDetail}>
                      Additional details and care instructions: {notes}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )}
          <Text style={styles.helper}>
            Review these details here. Update pet profiles in Settings.
          </Text>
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
        {isReady && availabilityReady ? (
          <BookingDateCalendar
            sitterId={sitter.id}
            serviceName={serviceName}
            bookings={bookings}
            isBlocked={(sitterId, date) =>
              isBlocked(sitterId, date) ||
              !getBookableTimes(sitterId, date, serviceName).some(
                (time) =>
                  !hasBookingDateConflict(
                    bookings,
                    sitterId,
                    date,
                    crossesDate(time),
                  ),
              )
            }
            selectedDates={selectedDates}
            onChange={(dates) => {
              setSelectedDates(dates);
              setTimeOpen(false);
              const nextTimes = commonAvailableTimes(
                dates,
                sitter.id,
                serviceName,
                getBookableTimes,
                getRanges,
              ).filter((time) =>
                dates.every(
                  (date) =>
                    !hasBookingDateConflict(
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
        ) : storageError || availabilityError ? (
          <Text style={styles.helper}>
            The sitter calendar could not load. Use the retry options below.
          </Text>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
        {selectedDates.map((date) => (
          <Text key={date} style={styles.helper}>
            {getRanges(sitter.id, date)
              .map((range) => formatDatedTimeRange(date, range))
              .join(" · ") || `${readableDate(date)} · No saved hours`}
          </Text>
        ))}
        <ErrorText message={errors.dates} />
        <View style={styles.field}>
          <Text style={styles.label}>Preferred time</Text>
          {selectedDates.length === 0 ? (
            <Text style={styles.helper}>
              Choose care dates to see the sitter&apos;s available times.
            </Text>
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
              {serviceName === "Overnight care" && selectedTime
                ? selectedDates.map((date) => {
                    const range = getRanges(sitter.id, date).find(
                      (item) => item.overnight && item.start === selectedTime,
                    );
                    return range ? (
                      <Text key={date} style={styles.helper}>
                        {formatDatedTimeRange(date, range)}
                      </Text>
                    ) : null;
                  })
                : null}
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

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Verification and communication</Text>
        <View style={styles.localNote}>
          <Ionicons
            name="shield-checkmark-outline"
            size={20}
            color={colors.primary}
          />
          <Text style={styles.localNoteText}>
            Sitter identity verification is not available yet. Ask for an
            introduction before confirming care.
          </Text>
        </View>
        <View style={styles.localNote}>
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={20}
            color={colors.primary}
          />
          <Text style={styles.localNoteText}>
            In-app chat is coming later. This form does not send a chat message.
          </Text>
        </View>
      </View>

      <View style={styles.saveSection}>
        <View style={styles.localNote}>
          <Ionicons
            name="document-text-outline"
            size={20}
            color={colors.primary}
          />
          <Text style={styles.localNoteText}>
            This request stays on this device until live delivery is connected.
            You can review its status in Bookings.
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
        {availabilityError && (
          <View style={styles.storageError}>
            <ErrorText message={availabilityError} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void retryAvailability();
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
          disabled={!profileReady || !isReady || !availabilityReady || isSaving}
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
  petHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  petImage: { width: 40, height: 40, borderRadius: radius.sm },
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
