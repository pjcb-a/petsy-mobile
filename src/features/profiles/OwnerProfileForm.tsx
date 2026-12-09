import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { Screen } from "@/components/ui/Screen";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";
import { hasMarketplaceIntent, marketplaceDestination, type MarketplaceIntent } from "@/features/roles/marketplaceIntent";

import { isValidEmail } from "./email";
import { isPetAgeRange, PET_AGE_RANGES, petAgeRange } from "./petAge";
import { combinedPetNotes } from "./petNotes";
import {
  breedOptionsFor,
  temperamentOptionsFor,
  type PetType,
} from "./petOptions";
import { PetSelectField } from "./PetSelectField";
import { pickProfileImage } from "./pickProfileImage";
import { PET_SIZE_CATEGORIES, petSizeCategoryForWeight } from "./petWeight";
import type { OwnerProfile, PetProfile } from "./ProfileStore";

const emptyPet = (): PetProfile => ({
  name: "",
  petType: undefined,
  weightKg: null,
  sizeCategory: null,
  weightUpdatedAt: null,
  gender: undefined,
  birthday: "",
  ageRange: null,
  breed: "",
  temperament: "",
  details: "",
  careNeeds: "",
  imageUri: null,
});

const SPECIES_CHOICES = [
  { label: "Cat", value: "Cat" },
  { label: "Dog", value: "Dog" },
  { label: "Others", value: "Other" },
] as const;

type Errors = Record<string, string | undefined>;

function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  emailField = false,
  readOnly = false,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  emailField?: boolean;
  readOnly?: boolean;
  error?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={readOnly ? `${label}, read only` : label}
        value={value}
        onChangeText={onChange}
        editable={!readOnly}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        keyboardType={emailField ? "email-address" : undefined}
        autoCapitalize={emailField ? "none" : undefined}
        autoComplete={emailField ? "email" : undefined}
        textAlignVertical={multiline ? "top" : "center"}
        style={[styles.input, multiline && styles.multiline, readOnly && styles.readOnlyInput]}
      />
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

function validateOwner(name: string, email: string, address: string): Errors {
  const next: Errors = {};
  if (name.trim().length < 2 || name.trim().length > 80)
    next.name = "Enter a name between 2 and 80 characters.";
  if (!isValidEmail(email)) next.email = "Enter a valid email address.";
  if (address.trim().length < 5 || address.trim().length > 200)
    next.address =
      "Enter an address or neighborhood between 5 and 200 characters.";
  return next;
}

function validatePet(pet: PetProfile): Errors {
  const next: Errors = {};
  if (pet.name.trim().length < 2 || pet.name.trim().length > 80)
    next.name = "Enter a name between 2 and 80 characters.";
  if (!pet.gender) next.gender = "Choose boy or girl.";
  if (!pet.petType) next.petType = "Choose a pet type.";
  if (!pet.sizeCategory || !PET_SIZE_CATEGORIES.includes(pet.sizeCategory))
    next.sizeCategory = "Choose a pet size.";
  if (pet.ageRange && !isPetAgeRange(pet.ageRange))
    next.ageRange = "Choose a valid age range.";
  if (breedOptionsFor(pet.petType).length > 0 && !pet.breed.trim())
    next.breed = "Choose a breed, Mixed breed, Other, or Unknown.";
  else if (pet.breed.length > 80)
    next.breed = "Keep the breed under 80 characters.";
  if (
    !pet.temperament ||
    !temperamentOptionsFor(pet.petType).includes(pet.temperament)
  )
    next.temperament = "Choose a temperament or Not sure.";
  if (combinedPetNotes(pet).length > 2000)
    next.details = "Keep additional details under 2,000 characters.";
  return next;
}

function hasErrors(errors: Errors) {
  return Object.values(errors).some(Boolean);
}

export function OwnerProfileForm({
  initial,
  registeredEmail,
  registeredName,
  save,
  mode = "setup",
  selectedPetIndex = 0,
  returnTo,
  intent,
}: {
  initial: OwnerProfile | null;
  registeredEmail: string;
  registeredName: string;
  save: (value: OwnerProfile) => Promise<void>;
  mode?: "setup" | "owner" | "pet" | "add-pet";
  selectedPetIndex?: number;
  returnTo?: "/sitters";
  intent?: MarketplaceIntent;
}) {
  const { showFeedback } = useFeedback();
  const [name, setName] = useState(initial?.name || registeredName);
  const email = registeredEmail;
  const [address, setAddress] = useState(initial?.address ?? "");
  const [petCount] = useState(
    mode === "add-pet"
      ? (initial?.petCount ?? 0) + 1
      : (initial?.petCount ?? 0),
  );
  const [pets, setPets] = useState<PetProfile[]>(() => {
    const existing = (initial?.pets ?? []).map((item) => ({ ...item,
      sizeCategory: item.sizeCategory ?? petSizeCategoryForWeight(item.weightKg) }));
    return mode === "add-pet" ? [...existing, emptyPet()] : existing;
  });
  const [step, setStep] = useState(
    mode === "pet"
      ? selectedPetIndex + 1
      : mode === "add-pet"
        ? (initial?.petCount ?? 0) + 1
        : 0,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);

  const petIndex = step - 1;
  const pet = petIndex >= 0 ? (pets[petIndex] ?? emptyPet()) : null;
  const totalSteps = mode === "setup" ? petCount + 1 : 1;
  const visibleStep = mode === "setup" ? step + 1 : 1;
  const progress = (visibleStep / totalSteps) * 100;

  function clearError(field: string) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSaveError(null);
  }

  function updatePet<K extends keyof PetProfile>(
    field: K,
    value: PetProfile[K],
  ) {
    setPets((current) => {
      const next = [...current];
      next[petIndex] = {
        ...(next[petIndex] ?? emptyPet()),
        [field]: value,
        ...(field === "imageUri" ? { photoPath: null } : {}),
      };
      return next;
    });
    clearError(field);
  }

  function updatePetNotes(value: string) {
    setPets((current) => {
      const next = [...current];
      next[petIndex] = {
        ...(next[petIndex] ?? emptyPet()),
        details: value,
        careNeeds: "",
      };
      return next;
    });
    clearError("details");
  }

  function changePetType(nextType: PetType) {
    setPets((current) => {
      const next = [...current];
      const previous = next[petIndex] ?? emptyPet();
      if (previous.petType === nextType) return current;
      const allowedBreeds = breedOptionsFor(nextType);
      const allowedTemperaments = temperamentOptionsFor(nextType);
      const breed = allowedBreeds.includes(previous.breed)
        ? previous.breed
        : "";
      const temperament = allowedTemperaments.includes(previous.temperament)
        ? previous.temperament
        : "";
      const archived = [
        previous.petType && !["Cat", "Dog", "Other"].includes(previous.petType)
          ? `Previously saved species: ${previous.petType}`
          : "",
        previous.breed && !breed
          ? `Previously saved breed: ${previous.breed}`
          : "",
        previous.temperament && !temperament
          ? `Previously saved temperament: ${previous.temperament}`
          : "",
      ].filter(Boolean);
      next[petIndex] = {
        ...previous,
        petType: nextType,
        breed,
        temperament,
        ...(archived.length
          ? {
              details: [combinedPetNotes(previous), ...archived]
                .filter(Boolean)
                .join("\n\n"),
              careNeeds: "",
            }
          : {}),
      };
      return next;
    });
    setErrors((current) => ({
      ...current,
      petType: undefined,
      breed: undefined,
      temperament: undefined,
      details: undefined,
    }));
    setSaveError(null);
  }

  async function pickImage() {
    if (pickingImage) return;
    setPickingImage(true);
    clearError("imageUri");
    try {
      const imageUri = await pickProfileImage("pet-photos");
      if (imageUri) updatePet("imageUri", imageUri);
    } catch {
      setErrors((current) => ({
        ...current,
        imageUri: "The image could not be added. Please try again.",
      }));
    } finally {
      setPickingImage(false);
    }
  }

  async function finish(profilePets: PetProfile[]) {
    setSaving(true);
    setSaveError(null);
    try {
      await save({
        name: name.trim(),
        email: email.trim(),
        address: address.trim(),
        petCount,
        pets: profilePets.slice(0, petCount).map((item, index) => {
          const sizeCategory = item.sizeCategory ?? null;
          const previousCategory = initial?.pets[index]?.sizeCategory ?? petSizeCategoryForWeight(initial?.pets[index]?.weightKg);
          const weightUpdatedAt = sizeCategory === previousCategory
            ? initial?.pets[index]?.weightUpdatedAt ?? null : new Date().toISOString();
          return {
            name: item.name.trim(),
            petType: item.petType,
            weightKg: null,
            sizeCategory,
            weightUpdatedAt,
            gender: item.gender,
            birthday: item.birthday,
            ageRange: petAgeRange(item),
            previousAge: item.previousAge,
            breed: item.breed.trim(),
            temperament: item.temperament.trim(),
            details: item.details.trim(),
            careNeeds: item.careNeeds.trim(),
            imageUri: item.imageUri,
            photoPath: item.photoPath ?? null,
          };
        }),
      });
      showFeedback(mode === "add-pet" ? "Pet added to your profile." : mode === "pet" ? "Pet details saved." : "Profile saved.");
      router.replace((mode === "setup" || mode === "add-pet") && intent && hasMarketplaceIntent(intent)
        ? marketplaceDestination(intent)
        : mode === "setup" ? returnTo ?? "/home" : mode === "owner" ? "/settings" : "/pets");
    } catch {
      setSaveError("Your profile could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function next() {
    if (step === 0) {
      const nextErrors = validateOwner(name, email, address);
      setErrors(nextErrors);
      if (hasErrors(nextErrors)) return;
      if (mode === "owner" || (mode === "setup" && petCount === 0)) {
        await finish(pets);
        return;
      }
      setPets((current) =>
        Array.from(
          { length: petCount },
          (_, index) => current[index] ?? emptyPet(),
        ),
      );
      setStep(1);
      return;
    }
    if (!pet) return;
    const nextErrors = validatePet(pet);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    if (mode === "setup" && step < petCount) {
      setStep(step + 1);
      setErrors({});
      return;
    }
    await finish(pets);
  }

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (mode === "add-pet" && intent && hasMarketplaceIntent(intent)) router.dismissTo(marketplaceDestination(intent));
          else if (mode === "pet" || mode === "add-pet") router.dismissTo("/pets");
          else if (step === 0)
            router.dismissTo("/settings");
          else {
            setStep(step - 1);
            setErrors({});
            setSaveError(null);
          }
        }}
        style={styles.back}
      >
        <Ionicons name="arrow-back" size={19} color={colors.primary} />
        <Text style={styles.backText}>
          {mode === "add-pet" && intent && hasMarketplaceIntent(intent)
            ? "Care request"
            : mode === "pet" || mode === "add-pet"
            ? "Manage pets"
            : mode === "owner" && step === 0
              ? "Settings"
              : step === 0
                ? "Settings"
                : "Back"}
        </Text>
      </Pressable>
      <Text style={styles.eyebrow}>
        {mode === "pet" || mode === "add-pet"
          ? "PET PROFILE"
          : "YOUR PETSY PROFILE"}
      </Text>
      <Text style={styles.title}>
        {step === 0
          ? mode === "owner"
            ? "Edit your profile"
            : "Welcome! Set up your profile"
          : mode === "pet"
            ? `Edit ${pet?.name.trim() || `pet ${step}`}`
            : mode === "add-pet"
              ? "Add a pet"
              : `Tell us about ${pet?.name.trim() || `pet ${step}`}`}
      </Text>
      <Text style={styles.subtitle}>
        {step === 0
          ? mode === "owner"
            ? "Update your name and address."
            : petCount > 0
              ? "Review your details, then finish the pet profiles already started."
              : "Add your details now. You can create pet profiles from your home screen later."
          : mode === "pet"
            ? "Update this pet's details and care needs."
            : mode === "add-pet"
              ? "Add the details a sitter needs to care for your pet."
              : `Pet ${step} of ${petCount}. Share the details a sitter needs to care for them.`}
      </Text>
      <View
        accessibilityLabel={`Step ${visibleStep} of ${totalSteps}`}
        style={styles.progressSection}
      >
        <Text style={styles.progressLabel}>
          Step {visibleStep} of {totalSteps}
        </Text>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${progress}%` as `${number}%` },
            ]}
          />
        </View>
      </View>

      {step === 0 ? (
        <View style={styles.card}>
          <Field
            label="Your name"
            value={name}
            onChange={(value) => {
              setName(value);
              clearError("name");
            }}
            placeholder="Your full name"
            error={errors.name}
          />
          <Field
            label="Email"
            value={email}
            onChange={() => undefined}
            placeholder="you@example.com"
            emailField
            readOnly
            error={errors.email}
          />
          <Field
            label="Address or neighborhood"
            value={address}
            onChange={(value) => {
              setAddress(value);
              clearError("address");
            }}
            placeholder="Barangay, Naga City, Camarines Sur"
            error={errors.address}
          />
        </View>
      ) : pet ? (
        <View style={styles.card}>
          <Field
            label="Pet name"
            value={pet.name}
            onChange={(value) => updatePet("name", value)}
            placeholder="Your pet's name"
            error={errors.name}
          />
          <View style={styles.field}>
            <Text style={styles.label}>Gender</Text>
            <View style={styles.choices}>
              {(["Boy", "Girl"] as const).map((gender) => (
                <Pressable
                  key={gender}
                  accessibilityRole="button"
                  accessibilityState={{ selected: pet.gender === gender }}
                  onPress={() => updatePet("gender", gender)}
                  style={[styles.choice, pet.gender === gender && styles.choiceSelected]}
                >
                  <Ionicons name={gender === "Boy" ? "male" : "female"} size={18} color={pet.gender === gender ? colors.primary : colors.textMuted} />
                  <Text style={[styles.choiceText, pet.gender === gender && styles.choiceTextSelected]}>{gender}</Text>
                </Pressable>
              ))}
            </View>
            {errors.gender ? <Text accessibilityRole="alert" style={styles.error}>{errors.gender}</Text> : null}
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Species</Text>
            <View style={styles.choices}>
              {SPECIES_CHOICES.map(({ label, value }) => {
                const selected = pet.petType === value || (value === "Other" && !!pet.petType && pet.petType !== "Cat" && pet.petType !== "Dog");
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => changePetType(value)}
                    style={[styles.choice, selected && styles.choiceSelected]}
                  >
                    <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {pet.petType && !["Cat", "Dog", "Other"].includes(pet.petType) ? (
              <Text style={styles.agePreview}>Saved species: {pet.petType}. Choose Others to use the general category.</Text>
            ) : null}
            {errors.petType ? <Text accessibilityRole="alert" style={styles.error}>{errors.petType}</Text> : null}
          </View>
          <PetSelectField
            label="Pet size"
            value={pet.sizeCategory ?? ""}
            options={PET_SIZE_CATEGORIES.map((category) => ({ value: category,
              label: category === "Small" ? "Small · up to 10 kg" :
                category === "Medium" ? "Medium · over 10 to 26 kg" :
                  category === "Large" ? "Large · over 26 to 45 kg" : "XL/Giant · over 45 kg" }))}
            onChange={(value) => {
              if (PET_SIZE_CATEGORIES.includes(value as typeof PET_SIZE_CATEGORIES[number]))
                updatePet("sizeCategory", value as typeof PET_SIZE_CATEGORIES[number]);
            }}
            placeholder="Choose a size category"
            error={errors.sizeCategory}
          />
          <Text style={styles.agePreview}>Choose the category that best matches your pet.</Text>
          <View style={styles.field}>
            <PetSelectField
              label="Age range"
              value={petAgeRange(pet) ?? ""}
              options={PET_AGE_RANGES.map((range) => ({
                label: range,
                value: range,
              }))}
              onChange={(value) => {
                if (isPetAgeRange(value)) updatePet("ageRange", value);
              }}
              placeholder="Choose age range (optional)"
              error={errors.ageRange}
            />
            <Text style={styles.agePreview}>
              An approximate age helps your sitter understand your pet&apos;s care
              needs.
            </Text>
            {petAgeRange(pet) && (
              <Pressable
                accessibilityRole="button"
                onPress={() => updatePet("ageRange", null)}
                style={styles.clearAge}
              >
                <Text style={styles.clearAgeText}>Clear age range</Text>
              </Pressable>
            )}
            {!petAgeRange(pet) && pet.previousAge && (
              <Text style={styles.agePreview}>
                Previously entered age: {pet.previousAge}
              </Text>
            )}
          </View>
          {pet.petType && breedOptionsFor(pet.petType).length > 0 ? (
            <PetSelectField
              label="Breed"
              value={pet.breed}
              options={[
                ...breedOptionsFor(pet.petType).map((breed) => ({
                  label: breed,
                  value: breed,
                })),
                ...(pet.breed &&
                !breedOptionsFor(pet.petType).includes(pet.breed)
                  ? [{ label: `${pet.breed} (saved)`, value: pet.breed }]
                  : []),
              ]}
              onChange={(value) => updatePet("breed", value)}
              placeholder="Search and choose breed"
              searchable
              error={errors.breed}
            />
          ) : pet.petType ? (
            <Text style={styles.agePreview}>
              Breed choices are not available for this pet type. Add any breed
              or species details below if needed.
            </Text>
          ) : null}
          <PetSelectField
            label="Temperament"
            value={pet.temperament}
            options={temperamentOptionsFor(pet.petType).map((item) => ({
              label: item,
              value: item,
            }))}
            onChange={(value) => updatePet("temperament", value)}
            placeholder={
              pet.petType ? "Choose temperament" : "Choose pet type first"
            }
            disabled={!pet.petType}
            error={errors.temperament}
          />
          <Field
            label="Additional details and care instructions (optional)"
            value={combinedPetNotes(pet)}
            onChange={updatePetNotes}
            placeholder="Feeding, medication, routines, or anything else a sitter should know"
            multiline
            error={errors.details}
          />
          <View style={styles.field}>
            <Text style={styles.label}>
              Pet image <Text style={styles.optional}>(optional)</Text>
            </Text>
            {pet.imageUri && (
              <Image
                accessibilityLabel={`${pet.name || `Pet ${step}`} photo`}
                source={{ uri: pet.imageUri }}
                style={styles.petImage}
              />
            )}
            <Pressable
              accessibilityRole="button"
              disabled={pickingImage}
              onPress={() => {
                void pickImage();
              }}
              style={styles.imageButton}
            >
              <Ionicons name="image-outline" size={20} color={colors.primary} />
              <Text style={styles.imageButtonText}>
                {pickingImage
                  ? "Adding image…"
                  : pet.imageUri
                    ? "Change image"
                    : "Add image"}
              </Text>
            </Pressable>
            {pet.imageUri && (
              <Pressable
                accessibilityRole="button"
                onPress={() => updatePet("imageUri", null)}
                style={styles.removeImage}
              >
                <Text style={styles.removeImageText}>Remove image</Text>
              </Pressable>
            )}
            {errors.imageUri && (
              <Text accessibilityRole="alert" style={styles.error}>
                {errors.imageUri}
              </Text>
            )}
          </View>
        </View>
      ) : null}

      {saveError && (
        <Text accessibilityRole="alert" style={styles.saveError}>
          {saveError}
        </Text>
      )}
      {(mode === "pet" ||
        mode === "add-pet" ||
        (mode === "owner" && step === 0) ||
        step === petCount) && (
        <Text style={styles.localNote}>
          {isBackendConfigured
            ? petCount === 0
              ? "Your profile is saved to your account. You can add pet profiles from Home later."
              : "Your owner and pet details, including photos, are saved to your account. Pet photos are private to you."
            : petCount === 0
              ? "Your profile is saved on this device. You can add pets from Home later."
              : "Your profile is saved on this device. It does not sync to another device yet."}
        </Text>
      )}
      <PrimaryButton
        label={
          saving
            ? "Saving…"
            : mode === "add-pet"
              ? "Save pet"
              : mode === "pet" || mode === "owner"
                ? "Save changes"
                : step === 0
                  ? petCount > 0 ? "Continue" : "Open my home"
                  : step < petCount
                    ? "Next pet"
                    : "Save and continue"
        }
        disabled={saving || pickingImage}
        busy={saving}
        onPress={() => {
          void next();
        }}
      />
    </Screen>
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
    marginBottom: spacing.lg,
  },
  progressSection: { gap: spacing.sm, marginBottom: spacing.xl },
  progressLabel: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  progressTrack: {
    height: 7,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.xl,
  },
  field: { gap: spacing.sm },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: {
    minHeight: 48,
    minWidth: 88,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    backgroundColor: colors.background,
  },
  choiceSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  choiceText: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  choiceTextSelected: { color: colors.primary },
  optional: { color: colors.textMuted, fontFamily: fontFamily.regular },
  agePreview: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  clearAge: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
  clearAgeText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 13,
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
  multiline: { minHeight: 96 },
  readOnlyInput: { backgroundColor: colors.surfaceMuted, color: colors.textMuted },
  counter: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
  },
  counterButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  count: {
    minWidth: 40,
    textAlign: "center",
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 16,
  },
  imageButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.input,
  },
  imageButtonText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  petImage: {
    width: 112,
    height: 112,
    borderRadius: radius.input,
    backgroundColor: colors.surfaceMuted,
  },
  removeImage: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
  removeImageText: {
    color: colors.error,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  saveError: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.md,
  },
  localNote: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    marginVertical: spacing.md,
  },
});
