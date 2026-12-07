import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { Screen } from "@/components/ui/Screen";
import { PetSelectField } from "@/features/profiles/PetSelectField";
import { pickProfileImage } from "@/features/profiles/pickProfileImage";
import { ProfileImageField } from "@/features/profiles/ProfileImage";
import { colors, fontFamily, layout, radius, spacing } from "@/styles/global";
import { isBackendConfigured } from "@/lib/backendConfig";

import { BusinessImages } from "./BusinessImages";
import type {
  BusinessProfile,
  BusinessProfileInput,
  BusinessService,
} from "./model";
import {
  assignServiceCategory,
  BUSINESS_SERVICE_CATEGORIES,
  categoryLabel,
  isBusinessServiceCategory,
  serviceCategory,
} from "./serviceCategories";

const newService = (): BusinessService => ({
  id: `service-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  name: "",
  description: "",
  imageUris: [],
});

type Errors = Record<string, string | undefined>;

export function BusinessProfileForm({
  initial,
  save,
  afterSave,
  adminManaged = false,
}: {
  initial: BusinessProfile | null;
  save: (profile: BusinessProfileInput) => Promise<void>;
  afterSave?: Href;
  adminManaged?: boolean;
}) {
  const { showFeedback } = useFeedback();
  const source = initial;
  const [name, setName] = useState(source?.name ?? "");
  const [description, setDescription] = useState(source?.description ?? "");
  const [address, setAddress] = useState(source?.address ?? "");
  const [logoUri, setLogoUri] = useState(source?.logoUri ?? null);
  const [logoPath, setLogoPath] = useState(source?.logoPath ?? null);
  const [imageUris, setImageUris] = useState(source?.imageUris ?? []);
  const [services, setServices] = useState<BusinessService[]>(
    source?.services.map((service) => ({
      ...service,
      category: serviceCategory(service) ?? undefined,
    })) ?? [newService()],
  );
  const [picking, setPicking] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  function editService(id: string, change: Partial<BusinessService>) {
    setServices((current) =>
      current.map((service) =>
        service.id === id ? { ...service, ...change } : service,
      ),
    );
    setErrors((current) => ({
      ...current,
      ...(change.category !== undefined
        ? { [`category-${id}`]: undefined }
        : {}),
      ...(change.description !== undefined
        ? { [`service-${id}`]: undefined }
        : {}),
    }));
    setSaveError(null);
  }

  async function addPicture(serviceId?: string) {
    if (picking) return;
    const key = serviceId ?? "business";
    setPicking(key);
    setSaveError(null);
    try {
      const uri = await pickProfileImage("business-photos");
      if (!uri) return;
      if (serviceId) {
        setServices((current) =>
          current.map((service) =>
            service.id === serviceId
              ? {
                  ...service,
                  imageUris: [...service.imageUris, uri].slice(0, 8),
                }
              : service,
          ),
        );
      } else {
        setImageUris((current) => [...current, uri].slice(0, 8));
      }
    } catch {
      setSaveError("The picture could not be added. Please try again.");
    } finally {
      setPicking(null);
    }
  }

  async function submit() {
    if (savingRef.current || picking) return;
    const nextErrors: Errors = {};
    if (name.trim().length < 2 || name.trim().length > 80)
      nextErrors.name = "Enter a business name (2–80 characters).";
    if (description.trim().length < 10 || description.trim().length > 500)
      nextErrors.description = "Add a short description (10–500 characters).";
    if (address.trim().length < 5 || address.trim().length > 200)
      nextErrors.address = "Enter a location or address (5–200 characters).";
    if (services.length === 0)
      nextErrors.services = "Add at least one service.";
    services.forEach((service) => {
      if (!isBusinessServiceCategory(service.category))
        nextErrors[`category-${service.id}`] = "Choose a service category.";
      if (
        service.description.trim().length < 5 ||
        service.description.trim().length > 250
      )
        nextErrors[`service-${service.id}`] =
          "Add a short description (5–250 characters).";
    });
    setErrors(nextErrors);
    setSaveError(null);
    if (Object.keys(nextErrors).length > 0) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await save({
        name: name.trim(),
        description: description.trim(),
        address: address.trim(),
        logoUri,
        logoPath,
        imageUris,
        services: services.map((service) => ({
          ...service,
          name: service.name.trim(),
          description: service.description.trim(),
        })),
      });
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Your business profile could not be saved. Please try again.");
      savingRef.current = false;
      setSaving(false);
      return;
    }
    showFeedback(adminManaged ? "Business listing created." : "Business profile saved.");
    router.replace(afterSave ?? "/business/home");
  }

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.dismissTo(afterSave ?? (initial ? "/business/home" : "/settings"))
        }
        style={styles.back}
      >
        <Ionicons name="arrow-back" color={colors.primary} size={19} />
        <Text style={styles.backText}>
          {adminManaged ? "Businesses" : afterSave ? "Application" : initial ? "Business home" : "Settings"}
        </Text>
      </Pressable>
      <Text style={styles.eyebrow}>PET BUSINESS</Text>
      <Text style={styles.title}>
        {adminManaged ? "Create a business listing" : initial ? "Edit your business" : "Set up your business"}
      </Text>
      <Text style={styles.subtitle}>
        {adminManaged
          ? "Add a business profile for pet owners to browse. You can change its public visibility in the Admin business list."
          : "Show pet owners what you offer and where to find you."}
      </Text>
      {isBackendConfigured && !adminManaged ? <Text style={styles.subtitle}>
        Your business details, services, and pictures are saved to your account. They appear in Stores only when your provider account is approved and eligible for public listing.
      </Text> : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Business details</Text>
        <ProfileImageField
          label="Business logo or profile picture"
          uri={logoUri}
          name={name}
          kind="business"
          picking={picking === "logo"}
          disabled={saving || Boolean(picking)}
          onPick={() => { void (async () => {
            setPicking("logo");
            setSaveError(null);
            try {
              const selected = await pickProfileImage("business-logo-photos", false);
              if (selected) { setLogoUri(selected); setLogoPath(null); }
            } catch (cause) {
              setSaveError(cause instanceof Error ? cause.message : "The picture could not be added. Please try again.");
            } finally { setPicking(null); }
          })(); }}
          onRemove={() => { setLogoUri(null); setLogoPath(null); }}
        />
        <Field
          label="Business name"
          value={name}
          onChange={(value) => {
            setName(value);
            setErrors((current) => ({ ...current, name: undefined }));
          }}
          error={errors.name}
          placeholder="Your business name"
        />
        <Field
          label="Short description"
          value={description}
          onChange={(value) => {
            setDescription(value);
            setErrors((current) => ({ ...current, description: undefined }));
          }}
          error={errors.description}
          placeholder="What makes your services helpful?"
          multiline
        />
        <Field
          label="Location or address"
          value={address}
          onChange={(value) => {
            setAddress(value);
            setErrors((current) => ({ ...current, address: undefined }));
          }}
          error={errors.address}
          placeholder="Barangay, Naga City, Camarines Sur"
        />
        <View style={styles.field}>
          <Text style={styles.label}>Business pictures (optional)</Text>
          <BusinessImages
            imageUris={imageUris}
            label="Business"
            adding={picking === "business"}
            onAdd={() => {
              void addPicture();
            }}
            onRemove={(index) =>
              setImageUris((current) =>
                current.filter((_, itemIndex) => itemIndex !== index),
              )
            }
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Services offered</Text>
        {services.map((service, index) => (
          <View key={service.id} style={styles.service}>
            <View style={styles.serviceHeader}>
              <Text style={styles.serviceTitle}>Service {index + 1}</Text>
              {services.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    setServices((current) =>
                      current.filter((item) => item.id !== service.id),
                    )
                  }
                  style={styles.removeService}
                >
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              ) : null}
            </View>
            <PetSelectField
              label="Service category"
              value={service.category ?? ""}
              options={BUSINESS_SERVICE_CATEGORIES.map((category) => ({
                label: category.label,
                value: category.id,
              }))}
              onChange={(value) => {
                if (!isBusinessServiceCategory(value)) return;
                editService(service.id, assignServiceCategory(service, value));
              }}
              placeholder="Choose a service category"
              error={errors[`category-${service.id}`]}
            />
            {service.name &&
            (!service.category ||
              service.name !== categoryLabel(service.category)) ? (
              <Text style={styles.legacyName}>
                Saved service name: {service.name}
              </Text>
            ) : null}
            <Field
              label="Short description"
              value={service.description}
              onChange={(value) =>
                editService(service.id, { description: value })
              }
              placeholder="What does this service include?"
              multiline
            />
            <Text style={styles.label}>Service pictures (optional)</Text>
            <BusinessImages
              imageUris={service.imageUris}
              label={service.name || `Service ${index + 1}`}
              adding={picking === service.id}
              onAdd={() => {
                void addPicture(service.id);
              }}
              onRemove={(imageIndex) =>
                editService(service.id, {
                  imageUris: service.imageUris.filter(
                    (_, itemIndex) => itemIndex !== imageIndex,
                  ),
                })
              }
            />
            {errors[`service-${service.id}`] ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {errors[`service-${service.id}`]}
              </Text>
            ) : null}
          </View>
        ))}
        {errors.services ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {errors.services}
          </Text>
        ) : null}
        {services.length < 10 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setServices((current) => [...current, newService()]);
              setErrors((current) => ({ ...current, services: undefined }));
            }}
            style={styles.addService}
          >
            <Ionicons
              name="add-circle-outline"
              size={20}
              color={colors.primary}
            />
            <Text style={styles.addText}>Add service</Text>
          </Pressable>
        ) : null}
      </View>

      {saveError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {saveError}
        </Text>
      ) : null}
      <PrimaryButton
        label={saving ? adminManaged ? "Creating listing…" : "Saving business…" : adminManaged ? "Create business listing" : "Save business profile"}
        busy={saving}
        disabled={saving || picking !== null}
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
  multiline,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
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
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        style={[styles.input, multiline && styles.multiline]}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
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
  },
  section: {
    marginTop: spacing.xxl,
    padding: layout.cardPadding,
    gap: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 19,
  },
  field: { gap: spacing.sm },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  legacyName: {
    color: colors.textMuted,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  input: {
    minHeight: layout.controlHeight,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 15,
  },
  multiline: { minHeight: 90, paddingVertical: spacing.md },
  service: {
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
  },
  serviceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  serviceTitle: {
    color: colors.text,
    fontFamily: fontFamily.extrabold,
    fontSize: 16,
  },
  removeService: { minHeight: 44, justifyContent: "center" },
  removeText: {
    color: colors.error,
    fontFamily: fontFamily.bold,
    fontSize: 13,
  },
  addService: {
    alignSelf: "flex-start",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  addText: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 14,
  },
  error: {
    color: colors.error,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
});
