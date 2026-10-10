import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import type { CareService } from "@/features/sitters/model";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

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
type ServiceDraft = { enabled: boolean; price: string; description: string };
type ServiceDrafts = Record<ServiceName, ServiceDraft>;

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
    initial?.listing ? String(initial.listing.experienceYears) : "0",
  );
  const [petTypes, setPetTypes] = useState(initial?.listing?.petTypes ?? []);
  const [maxPets, setMaxPets] = useState(
    initial?.listing ? String(initial.listing.maxPets) : "",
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
    initial?.schedule ?? emptySchedule,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const editing = !!initial?.listing;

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
    if (
      !Number.isInteger(Number(experienceYears)) ||
      Number(experienceYears) < 0 ||
      Number(experienceYears) > 50
    )
      nextErrors.experienceYears = "Enter 0–50 years of experience.";
    if (petTypes.length === 0)
      nextErrors.petTypes = "Choose at least one type of pet.";
    if (
      !Number.isInteger(Number(maxPets)) ||
      Number(maxPets) < 1 ||
      Number(maxPets) > 20
    )
      nextErrors.maxPets = "Enter a capacity from 1 to 20 pets.";
    const overnight = services["Overnight care"].enabled;
    const nights = overnight ? Number(longStayNights) : 0;
    if (overnight && (!Number.isInteger(nights) || nights < 1 || nights > 60))
      nextErrors.longStayNights = "Enter a longest stay from 1 to 60 nights.";
    if (schedule.mode === "custom" && schedule.dates.length === 0)
      nextErrors.schedule = "Choose at least one date or use Not set.";
    if (schedule.mode === "weekly" && schedule.weekdays.length === 0)
      nextErrors.schedule = "Choose at least one weekday or use Not set.";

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
      experienceYears: Number(experienceYears),
      careApproach: careApproach.trim(),
      maxPets: Number(maxPets),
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
        <Field
          label="Your care approach (optional)"
          value={careApproach}
          onChange={setCareApproach}
          placeholder="How you keep pets comfortable and owners informed"
          multiline
          error={errors.careApproach}
        />
        <Field
          label="Years of experience"
          value={experienceYears}
          onChange={(value) =>
            setExperienceYears(value.replace(/\D/g, "").slice(0, 2))
          }
          placeholder="0"
          keyboardType="number-pad"
          error={errors.experienceYears}
        />
        <Text style={styles.label}>Pets you care for</Text>
        <View style={styles.choiceRow}>
          {["Dogs", "Cats"].map((pet) => (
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
        <Field
          label="Maximum pets at once"
          value={maxPets}
          onChange={(value) => setMaxPets(value.replace(/\D/g, "").slice(0, 2))}
          placeholder="e.g. 3"
          keyboardType="number-pad"
          error={errors.maxPets}
        />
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
