import Ionicons from "@expo/vector-icons/Ionicons";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";

import { BirthdayPicker } from "./BirthdayPicker";
import { isValidEmail } from "./email";
import { formatPetAge } from "./petAge";
import { combinedPetNotes } from "./petNotes";
import { breedOptionsFor, isPetGender, isPetType, PET_TYPES, temperamentOptionsFor, type PetType } from "./petOptions";
import { PetSelectField } from "./PetSelectField";
import type { OwnerProfile, PetProfile } from "./ProfileStore";

const emptyPet = (): PetProfile => ({
  name: "",
  petType: undefined,
  gender: undefined,
  birthday: "",
  breed: "",
  temperament: "",
  details: "",
  careNeeds: "",
  imageUri: null,
});

type Errors = Record<string, string | undefined>;

function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  emailField = false,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  emailField?: boolean;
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
        multiline={multiline}
        keyboardType={emailField ? "email-address" : undefined}
        autoCapitalize={emailField ? "none" : undefined}
        autoComplete={emailField ? "email" : undefined}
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

function validateOwner(
  name: string,
  email: string,
  address: string,
): Errors {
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
  if (!formatPetAge(pet.birthday))
    next.birthday = "Enter a valid birthday on or before today.";
  if (breedOptionsFor(pet.petType).length > 0 && !pet.breed.trim())
    next.breed = "Choose a breed, Mixed breed, Other, or Unknown.";
  else if (pet.breed.length > 80)
    next.breed = "Keep the breed under 80 characters.";
  if (!pet.temperament || !temperamentOptionsFor(pet.petType).includes(pet.temperament))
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
  save,
  mode = "setup",
  selectedPetIndex = 0,
}: {
  initial: OwnerProfile | null;
  save: (value: OwnerProfile) => Promise<void>;
  mode?: "setup" | "owner" | "pet";
  selectedPetIndex?: number;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [petCount, setPetCount] = useState(initial?.petCount ?? 1);
  const [pets, setPets] = useState<PetProfile[]>(initial?.pets ?? [emptyPet()]);
  const [step, setStep] = useState(mode === "pet" ? selectedPetIndex + 1 : 0);
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);

  const petIndex = step - 1;
  const pet = petIndex >= 0 ? (pets[petIndex] ?? emptyPet()) : null;
  const calculatedAge = pet ? formatPetAge(pet.birthday) : null;
  const initialPetCount = initial?.petCount ?? 0;
  const totalSteps = mode === "setup" ? petCount + 1 : mode === "owner" ? Math.max(1, petCount - initialPetCount + 1) : 1;
  const visibleStep = mode === "setup" ? step + 1 : mode === "owner" ? (step === 0 ? 1 : step - initialPetCount + 1) : 1;
  const progress = (visibleStep / totalSteps) * 100;

  function clearError(field: string) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSaveError(null);
  }

  function updatePet<K extends keyof PetProfile>(field: K, value: PetProfile[K]) {
    setPets((current) => {
      const next = [...current];
      next[petIndex] = { ...(next[petIndex] ?? emptyPet()), [field]: value };
      return next;
    });
    clearError(field);
  }

  function updatePetNotes(value: string) {
    setPets((current) => {
      const next = [...current];
      next[petIndex] = { ...(next[petIndex] ?? emptyPet()), details: value, careNeeds: "" };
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
      const breed = allowedBreeds.includes(previous.breed) ? previous.breed : "";
      const temperament = allowedTemperaments.includes(previous.temperament) ? previous.temperament : "";
      // Older profiles have no pet type. Keep any displaced free-text values in notes.
      const archived = !previous.petType ? [
        previous.breed && !breed ? `Previously saved breed: ${previous.breed}` : "",
        previous.temperament && !temperament ? `Previously saved temperament: ${previous.temperament}` : "",
      ].filter(Boolean) : [];
      next[petIndex] = {
        ...previous,
        petType: nextType,
        breed,
        temperament,
        ...(archived.length ? { details: [combinedPetNotes(previous), ...archived].filter(Boolean).join("\n\n"), careNeeds: "" } : {}),
      };
      return next;
    });
    setErrors((current) => ({ ...current, petType: undefined, breed: undefined, temperament: undefined, details: undefined }));
    setSaveError(null);
  }

  async function pickImage() {
    if (pickingImage) return;
    setPickingImage(true);
    clearError("imageUri");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.6,
        base64: Platform.OS === "web",
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if (Platform.OS === "web") {
        if (!asset.base64) throw new Error("Missing image data");
        updatePet("imageUri", `data:image/jpeg;base64,${asset.base64}`);
      } else {
        const photos = new Directory(Paths.document, "pet-photos");
        photos.create({ idempotent: true });
        const extension =
          asset.mimeType === "image/png"
            ? "png"
            : asset.mimeType === "image/webp"
              ? "webp"
              : asset.mimeType === "image/heic"
                ? "heic"
                : "jpg";
        const destination = new File(
          photos,
          `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`,
        );
        await new File(asset.uri).copy(destination);
        updatePet("imageUri", destination.uri);
      }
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
        pets: profilePets.slice(0, petCount).map((item) => ({
          name: item.name.trim(),
          petType: item.petType,
          gender: item.gender,
          birthday: item.birthday,
          breed: item.breed.trim(),
          temperament: item.temperament.trim(),
          details: item.details.trim(),
          careNeeds: item.careNeeds.trim(),
          imageUri: item.imageUri,
        })),
      });
      router.replace(mode === "setup" ? "/home" : "/settings");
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
      if (mode === "owner" && initial && petCount <= initial.petCount) {
        await finish(pets);
        return;
      }
      setPets((current) =>
        Array.from(
          { length: petCount },
          (_, index) => current[index] ?? emptyPet(),
        ),
      );
      setStep(mode === "owner" ? initialPetCount + 1 : 1);
      return;
    }
    if (!pet) return;
    const nextErrors = validatePet(pet);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    if (mode !== "pet" && step < petCount) {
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
          if (mode === "pet") router.replace("/settings");
          else if (step === 0) router.replace(mode === "owner" ? "/settings" : "/choose-role");
          else {
            setStep(mode === "owner" && step === initialPetCount + 1 ? 0 : step - 1);
            setErrors({});
            setSaveError(null);
          }
        }}
        style={styles.back}
      >
        <Ionicons name="arrow-back" size={19} color={colors.primary} />
        <Text style={styles.backText}>
          {mode === "pet" || (mode === "owner" && step === 0) ? "Settings" : step === 0 ? "Choose role" : "Back"}
        </Text>
      </Pressable>
      <Text style={styles.eyebrow}>YOUR PETSY PROFILE</Text>
      <Text style={styles.title}>
        {step === 0
          ? mode === "owner" ? "Edit your profile" : "Welcome! Set up your profile"
          : mode === "pet" ? `Edit ${pet?.name.trim() || `pet ${step}`}` : `Tell us about ${pet?.name.trim() || `pet ${step}`}`}
      </Text>
      <Text style={styles.subtitle}>
        {step === 0
          ? mode === "owner" ? "Update your details and number of pets." : "Start with your details. Then we'll make a profile for each pet."
          : mode === "pet" ? "Update this pet's details and care needs." : `Pet ${step} of ${petCount}. Share the details a sitter needs to care for them.`}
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
            onChange={(value) => {
              setEmail(value);
              clearError("email");
            }}
            placeholder="you@example.com"
            emailField
            error={errors.email}
          />
          <Field
            label="Address or neighborhood"
            value={address}
            onChange={(value) => {
              setAddress(value);
              clearError("address");
            }}
            placeholder="Street or area, Metro Manila"
            error={errors.address}
          />
          <View style={styles.field}>
            <Text style={styles.label}>Number of pets</Text>
            <View style={styles.counter}>
              <Pressable
                accessibilityLabel="Remove one pet"
                accessibilityRole="button"
                accessibilityState={{ disabled: petCount <= 1 }}
                disabled={petCount <= 1}
                onPress={() => setPetCount((count) => count - 1)}
                style={styles.counterButton}
              >
                <Ionicons
                  name="remove"
                  size={21}
                  color={petCount <= 1 ? colors.borderStrong : colors.primary}
                />
              </Pressable>
              <Text
                accessibilityLabel={`${petCount} ${petCount === 1 ? "pet" : "pets"}`}
                style={styles.count}
              >
                {petCount}
              </Text>
              <Pressable
                accessibilityLabel="Add one pet"
                accessibilityRole="button"
                accessibilityState={{ disabled: petCount >= 20 }}
                disabled={petCount >= 20}
                onPress={() => setPetCount((count) => count + 1)}
                style={styles.counterButton}
              >
                <Ionicons
                  name="add"
                  size={21}
                  color={petCount >= 20 ? colors.borderStrong : colors.primary}
                />
              </Pressable>
            </View>
            {mode === "owner" && petCount < initialPetCount && (
              <Text style={styles.removalNote}>
                Saving will remove the last {initialPetCount - petCount} {initialPetCount - petCount === 1 ? "pet profile" : "pet profiles"}.
              </Text>
            )}
          </View>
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
          <PetSelectField
            label="Gender"
            value={pet.gender ?? ""}
            options={[
              { label: "Boy", value: "Boy", icon: "male" },
              { label: "Girl", value: "Girl", icon: "female" },
            ]}
            onChange={(value) => { if (isPetGender(value)) updatePet("gender", value); }}
            placeholder="Choose boy or girl"
            error={errors.gender}
          />
          <PetSelectField
            label="Pet type"
            value={pet.petType ?? ""}
            options={PET_TYPES.map((type) => ({ label: type, value: type }))}
            onChange={(value) => { if (isPetType(value)) changePetType(value); }}
            placeholder="Choose pet type"
            error={errors.petType}
          />
          <View style={styles.field}>
            <Text style={styles.label}>Birthday</Text>
            <BirthdayPicker value={pet.birthday} onChange={(value) => updatePet("birthday", value)} />
            {calculatedAge && (
              <Text style={styles.agePreview}>Age: {calculatedAge}</Text>
            )}
            {!calculatedAge && pet.previousAge && (
              <Text style={styles.agePreview}>
                Previously entered age: {pet.previousAge}. Add the exact
                birthday to continue.
              </Text>
            )}
            {errors.birthday && (
              <Text accessibilityRole="alert" style={styles.error}>
                {errors.birthday}
              </Text>
            )}
          </View>
          {pet.petType && breedOptionsFor(pet.petType).length > 0 ? (
            <PetSelectField
              label="Breed"
              value={pet.breed}
              options={[
                ...breedOptionsFor(pet.petType).map((breed) => ({ label: breed, value: breed })),
                ...(pet.breed && !breedOptionsFor(pet.petType).includes(pet.breed)
                  ? [{ label: `${pet.breed} (saved)`, value: pet.breed }]
                  : []),
              ]}
              onChange={(value) => updatePet("breed", value)}
              placeholder="Search and choose breed"
              searchable
              error={errors.breed}
            />
          ) : pet.petType ? (
            <Text style={styles.agePreview}>Breed choices are not available for this pet type. Add any breed or species details below if needed.</Text>
          ) : null}
          <PetSelectField
            label="Temperament"
            value={pet.temperament}
            options={temperamentOptionsFor(pet.petType).map((item) => ({ label: item, value: item }))}
            onChange={(value) => updatePet("temperament", value)}
            placeholder={pet.petType ? "Choose temperament" : "Choose pet type first"}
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
      {(mode === "pet" || (mode === "owner" && step === 0) || step === petCount) && (
        <Text style={styles.localNote}>
          Your profile is saved on this device. It does not sync to another
          device yet.
        </Text>
      )}
      <PrimaryButton
        label={
          saving
            ? "Saving…"
            : mode === "pet" || (mode === "owner" && step === 0 && petCount <= initialPetCount)
              ? "Save changes"
            : step === 0
              ? "Continue"
              : step < petCount
                ? "Next pet"
                : mode === "owner" ? "Save changes" : "Save and continue"
        }
        disabled={saving || pickingImage}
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
  optional: { color: colors.textMuted, fontFamily: fontFamily.regular },
  agePreview: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  removalNote: { color: colors.warning, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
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
