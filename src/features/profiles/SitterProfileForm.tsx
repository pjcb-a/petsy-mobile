import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { TimeSlotSelector } from "@/features/availability/TimeSlotSelector";
import { formatTimeSlot } from "@/features/availability/timeSlots";
import type { CareService } from "@/features/sitters/model";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import {
  isSitterListing,
  type Schedule,
  type SitterProfile,
} from "./ProfileStore";
import { PetSelectField, type PetOption } from "./PetSelectField";
import { emptySchedule, SchedulePicker } from "./SchedulePicker";

const options = [
  { name: "Drop-in visits", unit: "visit" },
  { name: "Dog walking", unit: "walk" },
  { name: "Overnight care", unit: "night" },
] as const;
type ServiceName = (typeof options)[number]["name"];
type ServiceDraft = { enabled: boolean; price: string; description: string };
type ServiceDrafts = Record<ServiceName, ServiceDraft>;
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const experienceOptions: PetOption[] = [
  { label: "Less than 1 year", value: "0" },
  ...[1, 2, 3, 4].map((year) => ({ label: `${year} ${year === 1 ? "year" : "years"}`, value: String(year) })),
  { label: "5+ years", value: "5+" },
];
const capacityOptions: PetOption[] = [
  ...[1, 2, 3, 4].map((count) => ({ label: String(count), value: String(count) })),
  { label: "5+", value: "5+" },
];

function optionsWithSavedValue(options: PetOption[], value: string, suffix: string): PetOption[] {
  return value && !options.some((option) => option.value === value)
    ? [...options.slice(0, -1), { label: `${value} ${suffix} (saved)`, value }, options[options.length - 1]]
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
  save,
}: {
  initial: SitterProfile | null;
  save: (profile: SitterProfile) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [careApproach, setCareApproach] = useState(
    initial?.listing?.careApproach ?? "",
  );
  const [experienceYears, setExperienceYears] = useState(
    initial?.listing ? (initial.listing.experienceYearsPlus ? "5+" : String(initial.listing.experienceYears)) : "",
  );
  const [petTypes, setPetTypes] = useState(initial?.listing?.petTypes ?? []);
  const [maxPets, setMaxPets] = useState(
    initial?.listing ? (initial.listing.maxPetsPlus ? "5+" : String(initial.listing.maxPets)) : "",
  );
  const [longStayNights, setLongStayNights] = useState(
    initial?.listing?.longStayNights
      ? String(initial.listing.longStayNights)
      : "",
  );
  const [introAvailable, setIntroAvailable] = useState(
    initial?.listing?.introAvailable ?? false,
  );
  const [services, setServices] = useState<ServiceDrafts>(() =>
    draftServices(initial),
  );
  const [schedule, setSchedule] = useState<Schedule>(
    initial?.schedule ?? { ...emptySchedule, mode: "weekly", weeklyTimeSlots: {} },
  );
  const [openWeekday, setOpenWeekday] = useState<number | null>(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const editing = !!initial?.listing;
  const savedExperience = initial?.listing ? (initial.listing.experienceYearsPlus ? "5+" : String(initial.listing.experienceYears)) : "";
  const savedCapacity = initial?.listing ? (initial.listing.maxPetsPlus ? "5+" : String(initial.listing.maxPets)) : "";
  const availableExperienceOptions = optionsWithSavedValue(experienceOptions, savedExperience, "years");
  const availableCapacityOptions = optionsWithSavedValue(capacityOptions, savedCapacity, "pets");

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

  function changeWeekdaySlots(day: number, slots: string[]) {
    setSchedule((current) => {
      const weeklyTimeSlots = { ...(current.weeklyTimeSlots ?? {}), [String(day)]: slots };
      return {
        ...current,
        weeklyTimeSlots,
        weekdays: weekdays.map((_, index) => index).filter((index) => weeklyTimeSlots[String(index)]?.length),
      };
    });
    setErrors({});
  }

  async function submit() {
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2 || name.trim().length > 80)
      nextErrors.name = "Enter a name between 2 and 80 characters.";
    if (address.trim().length < 5 || address.trim().length > 200)
      nextErrors.address = "Enter an address between 5 and 200 characters.";
    if (description.trim().length < 20 || description.trim().length > 1000)
      nextErrors.description = "Describe your care in 20–1,000 characters.";
    if (careApproach.trim().length > 500)
      nextErrors.careApproach = "Keep your care approach under 500 characters.";
    if (!availableExperienceOptions.some((option) => option.value === experienceYears))
      nextErrors.experienceYears = "Choose your years of experience.";
    if (petTypes.length === 0)
      nextErrors.petTypes = "Choose at least one type of pet.";
    if (!availableCapacityOptions.some((option) => option.value === maxPets))
      nextErrors.maxPets = "Choose how many pets you can care for.";
    const overnight = services["Overnight care"].enabled;
    const nights = overnight ? Number(longStayNights) : 0;
    if (overnight && (!Number.isInteger(nights) || nights < 1 || nights > 60))
      nextErrors.longStayNights = "Enter a longest stay from 1 to 60 nights.";
    if (schedule.mode === "custom" && schedule.dates.length === 0)
      nextErrors.schedule = "Choose at least one date or switch to a recurring pattern.";
    if (schedule.mode === "weekly" && schedule.weeklyTimeSlots === undefined && schedule.weekdays.length === 0)
      nextErrors.schedule = "Choose available times for at least one day.";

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
      return {
        name: option.name,
        unit: option.unit,
        description: draft.description.trim(),
        price,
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
    setSaving(true);
    setSaveError(null);
    try {
      await save({
        name: name.trim(),
        address: address.trim(),
        description: description.trim(),
        schedule,
        listing,
      });
      router.replace("/sitters/home");
    } catch {
      setSaveError("Your listing could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.replace(editing ? "/sitters/home" : "/choose-role")
        }
        style={styles.back}
      >
        <Ionicons name="arrow-back" size={19} color={colors.primary} />
        <Text style={styles.backText}>
          {editing ? "Sitter home" : "Choose role"}
        </Text>
      </Pressable>
      <Text style={styles.eyebrow}>YOUR PUBLIC LISTING</Text>
      <Text style={styles.title}>
        {editing ? "Edit your sitter profile" : "Set up your sitter profile"}
      </Text>
      <Text style={styles.subtitle}>
        These details appear in your card and help owners decide whether you are
        a good fit.
      </Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About you</Text>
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
          placeholder="e.g. Poblacion, Makati"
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
          <Text style={styles.help}>5+ means you can care for at least five pets. Confirm the exact number with each owner.</Text>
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
                  {option.name === "Overnight care" && (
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
                  )}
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

      <View style={styles.section}>
        <SchedulePicker
          value={schedule}
          onChange={setSchedule}
          audience="sitter"
        />
        <View style={styles.weeklyTimes}>
          <Text style={styles.sectionTitle}>Available times by day</Text>
          <Text style={styles.help}>Choose one-hour slots for each day. A day without slots is unavailable.</Text>
          {initial && initial.schedule.weeklyTimeSlots === undefined ? (
            <Text style={styles.help}>
              {initial.schedule.mode === "weekly" && initial.schedule.weekdays.length > 0
                ? `Previously saved weekdays: ${initial.schedule.weekdays.map((day) => weekdays[day]).join(", ")}. `
                : ""}
              Existing date-specific times stay in your calendar. Choose recurring slots for other days.
            </Text>
          ) : null}
          {[1, 2, 3, 4, 5, 6, 0].map((day) => {
            const slots = schedule.weeklyTimeSlots?.[String(day)] ?? [];
            const expanded = openWeekday === day;
            return (
              <View key={day} style={styles.dayBlock}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => setOpenWeekday(expanded ? null : day)}
                  style={styles.dayButton}
                >
                  <View style={styles.dayCopy}>
                    <Text style={styles.dayName}>{weekdays[day]}</Text>
                    <Text style={styles.daySummary}>
                      {slots.length ? `${slots.length} ${slots.length === 1 ? "slot" : "slots"} selected` : "Unavailable"}
                    </Text>
                  </View>
                  <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.primary} />
                </Pressable>
                {slots.length > 0 ? (
                  <Text style={styles.daySummary}>
                    {slots.slice(0, 2).map(formatTimeSlot).join(" · ")}
                    {slots.length > 2 ? ` · +${slots.length - 2} more` : ""}
                  </Text>
                ) : null}
                {expanded ? (
                  <TimeSlotSelector key={day} selected={slots} onChange={(next) => changeWeekdaySlots(day, next)} />
                ) : null}
              </View>
            );
          })}
        </View>
        {errors.schedule && (
          <Text accessibilityRole="alert" style={styles.error}>
            {errors.schedule}
          </Text>
        )}
      </View>
      {saveError && (
        <Text accessibilityRole="alert" style={styles.error}>
          {saveError}
        </Text>
      )}
      <Text style={styles.help}>
        Changes to this listing are saved on this device. Existing booking
        requests keep their original details.
      </Text>
      <PrimaryButton
        label={
          saving ? "Saving…" : editing ? "Save listing" : "Save and continue"
        }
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
  daySummary: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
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
