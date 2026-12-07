import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";
import { useAvailability } from "@/features/availability/AvailabilityStore";
import { readableDate } from "@/features/availability/dates";
import { TimeRangeEditor } from "@/features/availability/TimeRangeEditor";
import { WeeklyAvailabilityEditor } from "@/features/availability/WeeklyAvailabilityEditor";
import { hasValidWeeklySchedule } from "@/features/availability/weeklySchedule";
import { useRole } from "@/features/roles/RoleStore";
import {
  formatTimeRange,
  rangesFromSlots,
  type TimeRange,
} from "@/features/availability/timeSlots";
import type { CareService } from "@/features/sitters/model";
import { CURRENT_SITTER_ID } from "@/features/sitters/localSitter";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";
import { pickProfileImage } from "./pickProfileImage";
import { ProfileImageField } from "./ProfileImage";
import { isValidEmail } from "./email";

import { PetSelectField, type PetOption } from "./PetSelectField";
import {
  isSitterListing,
  type Schedule,
  type SitterProfile,
} from "./ProfileStore";
import { emptySchedule, SchedulePicker } from "./SchedulePicker";

const options = [
  { name: "Drop-in visits", unit: "visit" },
  { name: "Dog walking", unit: "walk" },
  { name: "Overnight care", unit: "night" },
] as const;
type ServiceName = (typeof options)[number]["name"];
type ServiceDraft = { enabled: boolean; price: string; description: string;
  durationMinutes: string; scheduling?: CareService["scheduling"];
  overnightDays: number[]; checkInStart: string; checkInEnd: string;
  checkOutStart: string; checkOutEnd: string };
type ServiceDrafts = Record<ServiceName, ServiceDraft>;
const experienceOptions: PetOption[] = [
  { label: "Less than 1 year", value: "0" },
  ...[1, 2, 3, 4].map((year) => ({
    label: `${year} ${year === 1 ? "year" : "years"}`,
    value: String(year),
  })),
  { label: "5+ years", value: "5+" },
];
const capacityOptions: PetOption[] = [
  ...[1, 2, 3, 4].map((count) => ({
    label: String(count),
    value: String(count),
  })),
  { label: "5+", value: "5+" },
];

function optionsWithSavedValue(
  options: PetOption[],
  value: string,
  suffix: string,
): PetOption[] {
  return value && !options.some((option) => option.value === value)
    ? [
        ...options.slice(0, -1),
        { label: `${value} ${suffix} (saved)`, value },
        options[options.length - 1],
      ]
    : options;
}

function draftServices(initial: SitterProfile | null): ServiceDrafts {
  const find = (name: ServiceName) =>
    initial?.listing?.services.find((service) => service.name === name);
  const draft = (name: ServiceName): ServiceDraft => {
    const service = find(name);
    return {
      enabled: !!service,
      price: service ? String(service.price) : "",
      description: service?.description ?? "",
      durationMinutes: service?.scheduling?.durationMinutes === undefined
        ? "" : String(service.scheduling.durationMinutes),
      scheduling: service?.scheduling,
      overnightDays: service?.scheduling?.overnightAvailability?.weekdays ?? [],
      checkInStart: service?.scheduling?.overnightAvailability?.checkIn.start ?? "",
      checkInEnd: service?.scheduling?.overnightAvailability?.checkIn.end ?? "",
      checkOutStart: service?.scheduling?.overnightAvailability?.checkOut.start ?? "",
      checkOutEnd: service?.scheduling?.overnightAvailability?.checkOut.end ?? "",
    };
  };
  return {
    "Drop-in visits": draft("Drop-in visits"),
    "Dog walking": draft("Dog walking"),
    "Overnight care": draft("Overnight care"),
  };
}

export function SitterProfileForm({
  initial,
  registeredName,
  save,
  afterSave,
}: {
  initial: SitterProfile | null;
  registeredName: string;
  save: (profile: SitterProfile) => Promise<void>;
  afterSave?: Href;
}) {
  const {
    isReady,
    error: availabilityError,
    retryLoad: retryAvailability,
    getRanges,
    isDateClosed,
    setDateRanges,
  } = useAvailability();
  const { providerClassification } = useRole();
  if (!isReady && providerClassification !== "organization")
    return (
      <Screen>
        {availabilityError ? (
          <>
            <Text accessibilityRole="alert" style={styles.error}>
              {availabilityError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void retryAvailability();
              }}
              style={styles.back}
            >
              <Text style={styles.backText}>Try again</Text>
            </Pressable>
          </>
        ) : (
          <LoadingState label="Loading availability…" />
        )}
      </Screen>
    );
  return (
    <ReadySitterProfileForm
      initial={initial}
      registeredName={registeredName}
      save={save}
      afterSave={afterSave}
      getSavedRange={(date) => getRanges(CURRENT_SITTER_ID, date)[0]}
      isDateClosed={(date) => isDateClosed(CURRENT_SITTER_ID, date)}
      setDateRanges={setDateRanges}
    />
  );
}

function ReadySitterProfileForm({
  initial,
  registeredName,
  save,
  afterSave,
  getSavedRange,
  isDateClosed,
  setDateRanges,
}: {
  initial: SitterProfile | null;
  registeredName: string;
  save: (profile: SitterProfile) => Promise<void>;
  afterSave?: Href;
  getSavedRange: (date: string) => TimeRange | undefined;
  isDateClosed: (date: string) => boolean;
  setDateRanges: (
    sitterId: string,
    dates: string[],
    range: TimeRange,
  ) => Promise<void>;
}) {
  const { showFeedback } = useFeedback();
  const { providerClassification } = useRole();
  const organization = providerClassification === "organization";
  const source = initial;
  const savedSchedule: Schedule = source?.schedule
    ? {
        ...source.schedule,
        mode: source.schedule.mode === "none" && !source.listing?.services.some((service) =>
          service.scheduling?.overnightAvailability) ? "weekly" : source.schedule.mode,
        dateRanges: {
          ...source.schedule.dateRanges,
          ...(!isBackendConfigured ? Object.fromEntries(
            source.schedule.dates.flatMap((date) => {
              const range = getSavedRange(date);
              return range ? [[date, range]] : [];
            }),
          ) : {}),
        },
      }
    : { ...emptySchedule, mode: "weekly", weeklyRanges: {} };
  const [name, setName] = useState(source?.name || registeredName);
  const [address, setAddress] = useState(source?.address ?? "");
  const [description, setDescription] = useState(source?.description ?? "");
  const [contactEmail, setContactEmail] = useState(source?.contactEmail ?? "");
  const [contactPhone, setContactPhone] = useState(source?.contactPhone ?? "");
  const [coverage, setCoverage] = useState(source?.coverage ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(source?.websiteUrl ?? "");
  const [facebookUrl, setFacebookUrl] = useState(source?.facebookUrl ?? "");
  const [imageUri, setImageUri] = useState(source?.imageUri ?? null);
  const [photoPath, setPhotoPath] = useState(source?.photoPath ?? null);
  const [pickingImage, setPickingImage] = useState(false);
  const careApproach = source?.listing?.careApproach ?? "";
  const [experienceYears, setExperienceYears] = useState(
    source?.listing
      ? source.listing.experienceYearsPlus
        ? "5+"
        : String(source.listing.experienceYears)
      : "",
  );
  const [petTypes, setPetTypes] = useState(source?.listing?.petTypes ?? []);
  const [maxPets, setMaxPets] = useState(
    source?.listing
      ? source.listing.maxPetsPlus
        ? "5+"
        : String(source.listing.maxPets)
      : "",
  );
  const [longStayNights, setLongStayNights] = useState(
    source?.listing?.longStayNights
      ? String(source.listing.longStayNights)
      : "",
  );
  const [introAvailable, setIntroAvailable] = useState(
    source?.listing?.introAvailable ?? false,
  );
  const [services, setServices] = useState<ServiceDrafts>(() =>
    draftServices(source ?? null),
  );
  const overnightDraft = services["Overnight care"];
  const hadLegacyOvernight = !!source?.listing?.services.some((service) =>
    service.name === "Overnight care" && !service.scheduling?.overnightAvailability);
  const needsOvernightWindows = !organization && overnightDraft.enabled && (!hadLegacyOvernight ||
    !!overnightDraft.overnightDays.length || !!overnightDraft.checkInStart ||
    !!overnightDraft.checkInEnd || !!overnightDraft.checkOutStart || !!overnightDraft.checkOutEnd);
  const [schedule, setSchedule] = useState<Schedule>(savedSchedule);
  const [openDayKey, setOpenDayKey] = useState<string | null>(null);
  const [generalRange, setGeneralRange] = useState<TimeRange | null>(() => {
    const saved = savedSchedule;
    return (
      Object.values(saved?.weeklyRanges ?? {})[0] ??
      Object.values(saved?.dateRanges ?? {})[0] ??
      rangesFromSlots(
        Object.values(saved?.weeklyTimeSlots ?? {})[0] ?? [],
      )[0] ??
      null
    );
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const editing = !!initial?.listing;
  const savedExperience = source?.listing
    ? source.listing.experienceYearsPlus
      ? "5+"
      : String(source.listing.experienceYears)
    : "";
  const savedCapacity = source?.listing
    ? source.listing.maxPetsPlus
      ? "5+"
      : String(source.listing.maxPets)
    : "";
  const availableExperienceOptions = optionsWithSavedValue(
    experienceOptions,
    savedExperience,
    "years",
  );
  const availableCapacityOptions = optionsWithSavedValue(
    capacityOptions,
    savedCapacity,
    "pets",
  );

  function changeService(
    serviceName: ServiceName,
    change: Partial<ServiceDraft>,
  ) {
    setServices((current) => ({
      ...current,
      [serviceName]: { ...current[serviceName], ...change },
    }));
    setErrors({});
  }

  function togglePetType(petType: string) {
    setPetTypes((current) =>
      current.includes(petType)
        ? current.filter((item) => item !== petType)
        : [...current, petType],
    );
    setErrors({});
  }

  function applyGeneralRange(range: TimeRange) {
    setGeneralRange(range);
    setSchedule((current) => {
      const dateRanges = { ...(current.dateRanges ?? {}) };
      current.dates.forEach((date) => {
        dateRanges[date] = range;
      });
      return { ...current, dateRanges };
    });
    setErrors({});
  }

  function changeIndividualRange(key: string, range: TimeRange) {
    setSchedule((current) =>
      ({ ...current, dateRanges: { ...(current.dateRanges ?? {}), [key]: range } }),
    );
    setErrors({});
  }

  async function submit() {
    if (savingRef.current || pickingImage) return;
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2 || name.trim().length > 80)
      nextErrors.name = "Enter a name between 2 and 80 characters.";
    if (address.trim().length < 5 || address.trim().length > 200)
      nextErrors.address = "Enter an address between 5 and 200 characters.";
    if (description.trim().length < 20 || description.trim().length > 1000)
      nextErrors.description = "Describe your care in 20–1,000 characters.";
    if (contactEmail.trim() && !isValidEmail(contactEmail.trim()))
      nextErrors.contactEmail = "Enter a valid contact email or leave this blank.";
    if (contactPhone.trim() && (contactPhone.trim().length < 7 || contactPhone.trim().length > 30))
      nextErrors.contactPhone = "Enter a phone number from 7 to 30 characters or leave this blank.";
    if (coverage.trim().length > 200)
      nextErrors.coverage = "Keep the service coverage under 200 characters.";
    if (careApproach.trim().length > 500)
      nextErrors.careApproach = "Keep your care approach under 500 characters.";
    if (
      !availableExperienceOptions.some(
        (option) => option.value === experienceYears,
      )
    )
      nextErrors.experienceYears = "Choose your years of experience.";
    if (petTypes.length === 0)
      nextErrors.petTypes = "Choose at least one type of pet.";
    if (!availableCapacityOptions.some((option) => option.value === maxPets))
      nextErrors.maxPets = "Choose how many pets you can care for.";
    const overnight = services["Overnight care"].enabled;
    const nights = overnight ? Number(longStayNights) : 0;
    if (overnight && (!Number.isInteger(nights) || nights < 1 || nights > 60))
      nextErrors.longStayNights = "Enter a longest stay from 1 to 60 nights.";
    const validWindow = (start: string, end: string) =>
      /^([01]\d|2[0-3]):[0-5]\d$/.test(start) &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(end) && start < end;
    if (!organization && needsOvernightWindows && (!overnightDraft.overnightDays.length ||
      !validWindow(overnightDraft.checkInStart, overnightDraft.checkInEnd) ||
      !validWindow(overnightDraft.checkOutStart, overnightDraft.checkOutEnd)))
      nextErrors.overnightAvailability = "Choose overnight days and valid HH:MM check-in and check-out windows.";
    if (!organization && schedule.mode === "none" && !(overnight && needsOvernightWindows &&
      Object.entries(services).every(([name, draft]) => name === "Overnight care" || !draft.enabled)))
      nextErrors.schedule = "Choose dates or weekdays with available times.";
    if (!organization && (
      schedule.mode === "custom" &&
      (schedule.dates.length === 0 ||
        schedule.dates.some((date) => !schedule.dateRanges?.[date]))
    ))
      nextErrors.schedule = "Choose dates and save a time range for each one.";
    if (!organization && schedule.mode === "weekly" && !hasValidWeeklySchedule(schedule))
      nextErrors.schedule =
        "Choose available weekdays and save at least one non-overlapping window for each.";

    const selected = options.filter((option) => services[option.name].enabled);
    if (selected.length === 0)
      nextErrors.services = "Choose at least one service.";
    const configured: CareService[] = selected.map((option) => {
      const draft = services[option.name];
      const price = Number(draft.price);
      if (!Number.isInteger(price) || price < 1 || price > 100000)
        nextErrors[`${option.name}-price`] =
          "Enter a whole-peso rate from ₱1 to ₱100,000.";
      if (
        draft.description.trim().length < 5 ||
        draft.description.trim().length > 120
      )
        nextErrors[`${option.name}-description`] =
          "Describe this service in 5–120 characters.";
      const durationText = draft.durationMinutes.trim();
      const duration = Number(durationText);
      if (option.name !== "Overnight care" && durationText &&
        (!Number.isInteger(duration) || duration < 1 || duration > 1440))
        nextErrors[`${option.name}-duration`] = "Enter a duration from 1 to 1,440 minutes.";
      const scheduling = { ...draft.scheduling };
      if (option.name !== "Overnight care") {
        if (durationText) scheduling.durationMinutes = duration;
        else delete scheduling.durationMinutes;
      } else if (!organization && needsOvernightWindows) {
        scheduling.overnightAvailability = {
          weekdays: [...draft.overnightDays].sort(),
          checkIn: { start: draft.checkInStart, end: draft.checkInEnd },
          checkOut: { start: draft.checkOutStart, end: draft.checkOutEnd },
        };
      }
      if (organization) delete scheduling.overnightAvailability;
      return {
        name: option.name,
        unit: option.unit,
        description: draft.description.trim(),
        price,
        ...(Object.keys(scheduling).length ? { scheduling } : {}),
      };
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const listing = {
      petTypes,
      experienceYears: experienceYears === "5+" ? 5 : Number(experienceYears),
      experienceYearsPlus: experienceYears === "5+",
      careApproach: careApproach.trim(),
      maxPets: maxPets === "5+" ? 5 : Number(maxPets),
      maxPetsPlus: maxPets === "5+",
      longStayNights: nights,
      introAvailable,
      services: configured,
    };
    if (!isSitterListing(listing)) {
      setSaveError("Please review your listing details and try again.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      await save({
        name: name.trim(),
        address: address.trim(),
        description: description.trim(),
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        coverage: coverage.trim() || undefined,
        websiteUrl: websiteUrl.trim() || undefined,
        facebookUrl: facebookUrl.trim() || undefined,
        imageUri,
        photoPath,
        schedule: organization ? { ...emptySchedule, mode: "none" } : schedule,
        listing,
      });
      if (!organization && schedule.mode === "custom" && !isBackendConfigured) {
        const groups = new Map<string, { range: TimeRange; dates: string[] }>();
        for (const date of schedule.dates) {
          const range = schedule.dateRanges?.[date];
          if (!range) continue;
          const key = `${range.start}|${range.end}|${range.overnight}`;
          const group = groups.get(key) ?? { range, dates: [] };
          group.dates.push(date);
          groups.set(key, group);
        }
        for (const group of groups.values())
          await setDateRanges(CURRENT_SITTER_ID, group.dates, group.range);
      }
      showFeedback(afterSave ? "Sitter details saved for your application."
        : organization ? "Organization listing and services saved." : "Sitter listing and availability saved.");
      router.replace(afterSave ?? "/sitters/home");
    } catch {
      setSaveError(
        "Your listing or its availability could not be fully saved. Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.dismissTo(afterSave ?? (editing ? "/sitters/home" : "/settings"))
        }
        style={styles.back}
      >
        <Ionicons name="arrow-back" size={19} color={colors.primary} />
        <Text style={styles.backText}>
          {afterSave ? "Application" : editing ? "Sitter home" : "Settings"}
        </Text>
      </Pressable>
      <Text style={styles.eyebrow}>{providerClassification === "organization" ? "ORGANIZATION PET SITTER LISTING"
        : afterSave ? "INDEPENDENT PET SITTER APPLICATION" : "INDEPENDENT PET SITTER LISTING"}</Text>
      <Text style={styles.title}>
        {editing ? "Edit your sitter profile" : "Set up your sitter profile"}
      </Text>
      <Text style={styles.subtitle}>
        {afterSave ? "These details remain private until your application is approved and Admin enables public visibility."
          : "These details appear in your card and help owners decide whether you are a good fit."}
      </Text>
      {afterSave ? <Text style={styles.subtitle}>{organization
        ? "Complete your organization profile and services before Admin makes it public. Customers request preferred dates for your team to confirm."
        : "Complete your service listing and availability before Admin makes it public. No documents are required in this pilot setup."}</Text> : null}
      {isBackendConfigured ? <Text style={styles.subtitle}>
        Your listing, calendar, and booking requests sync with your account.
      </Text> : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About you</Text>
        <ProfileImageField
          label="Profile picture"
          uri={imageUri}
          name={name}
          kind="sitter"
          picking={pickingImage}
          disabled={saving}
          onPick={() => { void (async () => {
            setPickingImage(true);
            setSaveError(null);
            try {
              const selected = await pickProfileImage("sitter-photos");
              if (selected) { setImageUri(selected); setPhotoPath(null); }
            } catch (cause) {
              setSaveError(cause instanceof Error ? cause.message : "The picture could not be added. Please try again.");
            } finally { setPickingImage(false); }
          })(); }}
          onRemove={() => { setImageUri(null); setPhotoPath(null); }}
        />
        <Field
          label="Your name"
          value={name}
          onChange={setName}
          placeholder="Your full name"
          error={errors.name}
        />
        <Field
          label="Neighborhood or service area"
          value={address}
          onChange={setAddress}
          placeholder="e.g. Barangay San Felipe, Naga City, Camarines Sur"
          error={errors.address}
        />
        <Field
          label="A little about you"
          value={description}
          onChange={setDescription}
          placeholder="Your experience and the care you offer"
          multiline
          error={errors.description}
        />
        <Field label="Contact email (optional)" value={contactEmail} onChange={setContactEmail}
          placeholder="you@example.com" error={errors.contactEmail} />
        <Field label="Contact phone (optional)" value={contactPhone} onChange={setContactPhone}
          placeholder="Your preferred contact number" error={errors.contactPhone} />
        <Field label="Service coverage (optional)" value={coverage} onChange={setCoverage}
          placeholder="Areas where you provide care" error={errors.coverage} />
        <Field label="Website (optional, https://)" value={websiteUrl} onChange={setWebsiteUrl} placeholder="https://example.com" />
        <Field label="Facebook page (optional, https://)" value={facebookUrl} onChange={setFacebookUrl} placeholder="https://www.facebook.com/..." />
        <PetSelectField
          label="Years of experience"
          value={experienceYears}
          options={availableExperienceOptions}
          onChange={setExperienceYears}
          placeholder="Choose experience"
          error={errors.experienceYears}
        />
        <Text style={styles.label}>Pets you care for</Text>
        <View style={styles.choiceRow}>
          {["Dogs", "Cats", "Other animals"].map((pet) => (
            <Choice
              key={pet}
              label={pet}
              selected={petTypes.includes(pet)}
              onPress={() => togglePetType(pet)}
            />
          ))}
        </View>
        {errors.petTypes && (
          <Text accessibilityRole="alert" style={styles.error}>
            {errors.petTypes}
          </Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Care limits and introductions</Text>
        <PetSelectField
          label="Maximum pets at once"
          value={maxPets}
          options={availableCapacityOptions}
          onChange={setMaxPets}
          placeholder="Choose capacity"
          error={errors.maxPets}
        />
        {maxPets === "5+" ? (
          <Text style={styles.help}>
            5+ means you can care for at least five pets. Confirm the exact
            number with each owner.
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: introAvailable }}
          onPress={() => setIntroAvailable((value) => !value)}
          style={styles.switchRow}
        >
          <Ionicons
            name={introAvailable ? "checkbox" : "square-outline"}
            size={25}
            color={colors.primary}
          />
          <View style={styles.switchCopy}>
            <Text style={styles.label}>Offer a meet-and-greet</Text>
            <Text style={styles.help}>
              Owners can request an introduction before booking.
            </Text>
          </View>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Services and rates</Text>
        <Text style={styles.help}>
          Choose the care you offer and set your own price in Philippine pesos.
        </Text>
        <Text style={styles.help}>
          Appointments start every 30 minutes. Petsy allows one sitter reservation per date, regardless of pet capacity.
        </Text>
        {options.map((option) => {
          const draft = services[option.name];
          return (
            <View key={option.name} style={styles.serviceBlock}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: draft.enabled }}
                onPress={() =>
                  changeService(option.name, { enabled: !draft.enabled })
                }
                style={styles.serviceToggle}
              >
                <Ionicons
                  name={draft.enabled ? "checkbox" : "square-outline"}
                  size={25}
                  color={colors.primary}
                />
                <Text style={styles.serviceName}>{option.name}</Text>
              </Pressable>
              {draft.enabled && (
                <View style={styles.serviceFields}>
                  <Field
                    label={`Rate per ${option.unit} (₱)`}
                    value={draft.price}
                    onChange={(value) =>
                      changeService(option.name, {
                        price: value.replace(/\D/g, "").slice(0, 6),
                      })
                    }
                    placeholder="Enter your rate"
                    keyboardType="number-pad"
                    error={errors[`${option.name}-price`]}
                  />
                  <Field
                    label="What is included"
                    value={draft.description}
                    onChange={(value) =>
                      changeService(option.name, { description: value })
                    }
                    placeholder="Short description owners will see"
                    error={errors[`${option.name}-description`]}
                  />
                  {option.name !== "Overnight care" ? <>
                    <Field
                      label="Appointment length (minutes)"
                      value={draft.durationMinutes}
                      onChange={(value) => changeService(option.name, {
                        durationMinutes: value.replace(/\D/g, "").slice(0, 4),
                      })}
                      placeholder="60 (current booking length)"
                      keyboardType="number-pad"
                      error={errors[`${option.name}-duration`]}
                    />
                    <Text style={styles.help}>Leave blank to keep the existing 60-minute length.</Text>
                  </> : null}
                  {option.name === "Overnight care" && (<>
                    <Field
                      label="Longest stay in nights"
                      value={longStayNights}
                      onChange={(value) =>
                        setLongStayNights(value.replace(/\D/g, "").slice(0, 2))
                      }
                      placeholder="e.g. 14"
                      keyboardType="number-pad"
                      error={errors.longStayNights}
                    />
                    {!organization ? <><Text style={styles.help}>Choose the nights you offer care. These are separate from daytime working hours.</Text>
                    <View style={styles.choiceRow}>
                      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) =>
                        <Choice key={day} label={day} selected={draft.overnightDays.includes(index)}
                          onPress={() => changeService(option.name, { overnightDays:
                            draft.overnightDays.includes(index)
                              ? draft.overnightDays.filter((value) => value !== index)
                              : [...draft.overnightDays, index] })} />)}
                    </View>
                    <Field label="Check-in window starts (HH:MM)" value={draft.checkInStart}
                      onChange={(value) => changeService(option.name, { checkInStart: value })} placeholder="18:00" />
                    <Field label="Check-in window ends (HH:MM)" value={draft.checkInEnd}
                      onChange={(value) => changeService(option.name, { checkInEnd: value })} placeholder="21:00" />
                    <Field label="Check-out window starts (HH:MM)" value={draft.checkOutStart}
                      onChange={(value) => changeService(option.name, { checkOutStart: value })} placeholder="07:00" />
                    <Field label="Check-out window ends (HH:MM)" value={draft.checkOutEnd}
                      onChange={(value) => changeService(option.name, { checkOutEnd: value })} placeholder="10:00" />
                    {hadLegacyOvernight && !needsOvernightWindows ? <Text style={styles.help}>
                      Existing overnight ranges remain available until you save separate windows.
                    </Text> : null}</> : <Text style={styles.help}>Customers can request overnight dates and preferred check-in times. Your organization confirms the schedule.</Text>}
                    {errors.overnightAvailability ? <Text accessibilityRole="alert" style={styles.error}>
                      {errors.overnightAvailability}
                    </Text> : null}
                  </>)}
                </View>
              )}
            </View>
          );
        })}
        {errors.services && (
          <Text accessibilityRole="alert" style={styles.error}>
            {errors.services}
          </Text>
        )}
      </View>

      {!organization ? <View style={styles.section}>
        <SchedulePicker
          value={schedule}
          onChange={(next) => {
            if (generalRange && next.mode === "custom") {
              const dateRanges = { ...(next.dateRanges ?? {}) };
              next.dates.forEach((date) => {
                dateRanges[date] ??= generalRange;
              });
              setSchedule({ ...next, dateRanges });
            } else setSchedule(next);
            setErrors({});
          }}
          audience="sitter"
          showWeekdays={false}
          allowNone={overnightDraft.enabled && !services["Drop-in visits"].enabled &&
            !services["Dog walking"].enabled}
        />
        {schedule.mode === "weekly" ? (
          <WeeklyAvailabilityEditor value={schedule} onChange={(next) => { setSchedule(next); setErrors({}); }} disabled={saving} />
        ) : schedule.mode !== "none" ? (
          <View style={styles.weeklyTimes}>
            <Text style={styles.sectionTitle}>Time range for selected dates</Text>
            <Text style={styles.help}>
              Save one range for all selected days. Open a day below to adjust
              it individually.
            </Text>
            <TimeRangeEditor value={generalRange} onSave={applyGeneralRange} />
            {schedule.dates.map((date) => ({
              key: date,
              label: readableDate(date),
            })).map(({ key, label }) => {
              const range = schedule.dateRanges?.[key];
              const expanded = openDayKey === key;
              return (
                <View key={key} style={styles.dayBlock}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    onPress={() => setOpenDayKey(expanded ? null : key)}
                    style={styles.dayButton}
                  >
                    <View style={styles.dayCopy}>
                      <Text style={styles.dayName}>{label}</Text>
                      <Text style={styles.daySummary}>
                        {schedule.mode === "custom" && isDateClosed(key)
                          ? "Unavailable in calendar · "
                          : ""}
                        {range ? formatTimeRange(range) : "No time range saved"}
                      </Text>
                    </View>
                    <Ionicons
                      name={expanded ? "chevron-up" : "chevron-down"}
                      size={18}
                      color={colors.primary}
                    />
                  </Pressable>
                  {expanded ? (
                    <TimeRangeEditor
                      key={key}
                      value={range ?? generalRange}
                      onSave={(next) => changeIndividualRange(key, next)}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={styles.help}>
            Set times for specific dates in your sitter calendar.
          </Text>
        )}
        {errors.schedule && (
          <Text accessibilityRole="alert" style={styles.error}>
            {errors.schedule}
          </Text>
        )}
      </View> : <View style={styles.section}>
        <Text style={styles.sectionTitle}>Scheduling</Text>
        <Text style={styles.help}>You do not need to publish team availability. Customers request preferred dates and times, then your organization confirms or proposes a schedule.</Text>
      </View>}
      {saveError && (
        <Text accessibilityRole="alert" style={styles.error}>
          {saveError}
        </Text>
      )}
      <PrimaryButton
        label={
          saving ? "Saving…" : editing ? "Save listing" : "Save and continue"
        }
        busy={saving}
        disabled={saving}
        onPress={() => {
          void submit();
        }}
      />
    </Screen>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  multiline = false,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  keyboardType?: "number-pad";
  multiline?: boolean;
  error?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        style={[styles.input, multiline && styles.multiline]}
      />
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.choice, selected && styles.selectedChoice]}
    >
      <Text style={[styles.choiceText, selected && styles.selectedText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: {
    alignSelf: "flex-start",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  backText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: fontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1,
    marginTop: spacing.xl,
  },
  title: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 29,
    marginTop: spacing.sm,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  section: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 19,
  },
  field: { gap: spacing.sm },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  help: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: spacing.md,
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
    fontSize: 14,
  },
  multiline: { minHeight: 88 },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
  },
  selectedChoice: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  choiceText: {
    color: colors.textMuted,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  selectedText: { color: colors.primary },
  weeklyTimes: { gap: spacing.md },
  dayBlock: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  dayButton: {
    minHeight: layout.minimumTouchTarget,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  dayCopy: { flex: 1, gap: spacing.xs },
  dayName: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  daySummary: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 52,
  },
  switchCopy: { flex: 1 },
  serviceBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  serviceToggle: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  serviceName: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 15,
  },
  serviceFields: { paddingLeft: spacing.md, gap: spacing.md },
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
});
