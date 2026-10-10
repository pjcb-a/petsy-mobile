import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAvailability } from "@/features/availability/AvailabilityStore";
import { datesInRange, isValidIsoDate, todayIso } from "@/features/availability/dates";
import { useBookings, type BookingInput } from "@/features/bookings/BookingStore";
import { isDateBooked } from "@/features/bookings/bookingDates";
import type { Sitter } from "@/features/sitters/model";
import { useProfiles } from "@/features/profiles/ProfileStore";
import { formatPetAge } from "@/features/profiles/petAge";
import { colors, fontFamily, fontSize, layout, radius, spacing } from "@/styles/global";

type Field = "ownerName" | "ownerAddress" | "ownerContact" | "serviceName" | "petCount" | "petDetails" | "startDate" | "endDate" | "timePreference" | "careNotes";
type FormErrors = Partial<Record<Field, string>>;

function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

function validate(input: BookingInput, sitter: Sitter, isBlocked: (sitterId: string, date: string) => boolean): FormErrors {
  const errors: FormErrors = {};
  if (input.ownerName.length < 2 || input.ownerName.length > 80) errors.ownerName = "Enter your name (2–80 characters).";
  if (!input.ownerAddress || input.ownerAddress.length < 5 || input.ownerAddress.length > 200) errors.ownerAddress = "Enter the care address (5–200 characters).";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.ownerContact) && !/^\+?[0-9\s()-]{9,18}$/.test(input.ownerContact)) {
    errors.ownerContact = "Enter a valid email or phone number.";
  }
  if (!sitter.services.some((service) => service.name === input.serviceName)) errors.serviceName = "Choose a care service.";
  if (!Number.isInteger(input.petCount) || input.petCount < 1 || input.petCount > sitter.maxPets) {
    errors.petCount = `This sitter can care for up to ${sitter.maxPets} ${sitter.maxPets === 1 ? "pet" : "pets"} at a time.`;
  }
  if (input.petDetails.length < 3) errors.petDetails = "Tell us about your pet or pets.";
  else if (input.petDetails.length > 300) errors.petDetails = "Keep pet details under 300 characters.";
  if (!isValidIsoDate(input.startDate)) errors.startDate = "Enter a valid start date.";
  else if (input.startDate < todayIso()) errors.startDate = "Choose today or a future date.";
  if (!isValidIsoDate(input.endDate)) errors.endDate = "Enter a valid end date.";
  else if (isValidIsoDate(input.startDate) && input.endDate < input.startDate) errors.endDate = "End date must be on or after the start date.";
  else if (input.serviceName === "Overnight care" && input.endDate === input.startDate) errors.endDate = "Overnight care needs a checkout date after the start date.";
  if (!errors.startDate && !errors.endDate) {
    const dates = datesInRange(input.startDate, input.endDate);
    if (dates.length === 0 || dates.length > 366) errors.endDate = "Choose a stay shorter than one year.";
    else if (input.serviceName === "Overnight care" && dates.length - 1 > sitter.longStayNights) errors.endDate = `This sitter offers stays of up to ${sitter.longStayNights} nights.`;
    else if (dates.some((date) => isBlocked(sitter.id, date))) errors.startDate = "This sitter is unavailable on one or more selected dates.";
  }
  if (input.timePreference.length > 80) errors.timePreference = "Keep the time preference under 80 characters.";
  if (input.careNotes.length > 1000) errors.careNotes = "Keep care notes under 1,000 characters.";
  return errors;
}

function ErrorText({ message }: { message?: string }) {
  return message ? <Text accessibilityRole="alert" style={styles.errorText}>{message}</Text> : null;
}

export function BookingForm({ sitter }: { sitter: Sitter }) {
  const { owner } = useProfiles();
  const { bookings, isReady, error: storageError, createBooking, retryLoad } = useBookings();
  const { isReady: availabilityReady, error: availabilityError, isBlocked, retryLoad: retryAvailability } = useAvailability();
  const [ownerName, setOwnerName] = useState(owner?.name ?? "");
  const [ownerAddress, setOwnerAddress] = useState(owner?.address ?? "");
  const [ownerContact, setOwnerContact] = useState("");
  const [serviceName, setServiceName] = useState(sitter.services[0]?.name ?? "");
  const [serviceOpen, setServiceOpen] = useState(false);
  const [petCount, setPetCount] = useState(owner?.petCount ?? 1);
  const [petDetails, setPetDetails] = useState(
    owner?.pets.map((pet) => `${pet.name} (${formatPetAge(pet.birthday) ?? "age unknown"}, ${pet.breed}): ${pet.temperament}. ${pet.details}`).join("\n").slice(0, 300) ?? "",
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [timePreference, setTimePreference] = useState("");
  const [careNotes, setCareNotes] = useState(
    owner?.pets.map((pet) => `${pet.name}: ${pet.careNeeds}`).join("\n").slice(0, 1000) ?? "",
  );
  const [introPreferred, setIntroPreferred] = useState(sitter.introAvailable);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function clearError(field: Field) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSaveError(null);
  }

  async function handleSave() {
    const input: BookingInput = {
      sitterId: sitter.id,
      sitterName: sitter.name,
      ownerName: ownerName.trim(),
      ownerAddress: ownerAddress.trim(),
      ownerContact: ownerContact.trim(),
      serviceName,
      petCount,
      petDetails: petDetails.trim(),
      startDate,
      endDate,
      timePreference: timePreference.trim(),
      careNotes: careNotes.trim(),
      introPreferred,
    };
    const nextErrors = validate(input, sitter, (sitterId, date) => isBlocked(sitterId, date) || isDateBooked(bookings, sitterId, date));
    setErrors(nextErrors);
    setSaveError(null);
    if (Object.keys(nextErrors).length > 0) return;
    setIsSaving(true);
    try {
      const booking = await createBooking(input);
      router.replace({ pathname: "/bookings/receipt/[id]", params: { id: booking.id } });
    } catch {
      setSaveError("Your request could not be recorded. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={styles.form}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your details</Text>
        <View style={styles.field}>
          <Text style={styles.label}>Your name</Text>
          <TextInput accessibilityLabel="Your name" autoComplete="name" onChangeText={(value) => { setOwnerName(value); clearError("ownerName"); }} placeholder="Name the sitter can recognize" placeholderTextColor={colors.textMuted} style={styles.input} value={ownerName} />
          <ErrorText message={errors.ownerName} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Care address</Text>
          <TextInput accessibilityLabel="Care address" onChangeText={(value) => { setOwnerAddress(value); clearError("ownerAddress"); }} placeholder="Where care will take place" placeholderTextColor={colors.textMuted} style={styles.input} value={ownerAddress} />
          <ErrorText message={errors.ownerAddress} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Email or phone</Text>
          <TextInput accessibilityLabel="Email or phone" autoCapitalize="none" keyboardType="email-address" onChangeText={(value) => { setOwnerContact(value); clearError("ownerContact"); }} placeholder="How the sitter can reach you" placeholderTextColor={colors.textMuted} style={styles.input} value={ownerContact} />
          <ErrorText message={errors.ownerContact} />
        </View>
      </View>
      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}><Text style={styles.stepText}>1</Text></View>
          <Text style={styles.sectionTitle}>What care do you need?</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Care service</Text>
          <Pressable accessibilityLabel="Choose a care service" accessibilityRole="button" accessibilityState={{ expanded: serviceOpen }} onPress={() => setServiceOpen(!serviceOpen)} style={styles.select}>
            <Text style={styles.selectText}>{serviceName || "Choose a service"}</Text>
            <Ionicons name={serviceOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
          </Pressable>
          {serviceOpen && (
            <View style={styles.options}>
              {sitter.services.map((service) => (
                <Pressable key={service.name} accessibilityRole="button" onPress={() => { setServiceName(service.name); setServiceOpen(false); clearError("serviceName"); }} style={styles.option}>
                  <Text style={styles.optionText}>{service.name}</Text>
                  {serviceName === service.name && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                </Pressable>
              ))}
            </View>
          )}
          <ErrorText message={errors.serviceName} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Number of pets</Text>
          <View style={styles.petCounter}>
            <Pressable accessibilityLabel="Remove one pet" accessibilityRole="button" accessibilityState={{ disabled: petCount <= 1 }} disabled={petCount <= 1} onPress={() => { setPetCount((count) => count - 1); clearError("petCount"); }} style={styles.counterButton}>
              <Ionicons name="remove" size={20} color={petCount <= 1 ? colors.borderStrong : colors.primary} />
            </Pressable>
            <Text accessibilityLabel={`${petCount} ${petCount === 1 ? "pet" : "pets"}`} style={styles.count}>{petCount}</Text>
            <Pressable accessibilityLabel="Add one pet" accessibilityRole="button" accessibilityState={{ disabled: petCount >= sitter.maxPets }} disabled={petCount >= sitter.maxPets} onPress={() => { setPetCount((count) => count + 1); clearError("petCount"); }} style={styles.counterButton}>
              <Ionicons name="add" size={20} color={petCount >= sitter.maxPets ? colors.borderStrong : colors.primary} />
            </Pressable>
          </View>
          <Text style={styles.helper}>Up to {sitter.maxPets} {sitter.maxPets === 1 ? "pet" : "pets"} with {sitter.name.split(" ")[0]}.</Text>
          <ErrorText message={errors.petCount} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Tell us about your pets</Text>
          <TextInput accessibilityLabel="Pet names, types, and care needs" multiline onChangeText={(value) => { setPetDetails(value); clearError("petDetails"); }} placeholder="Names, pet types, ages, and anything the sitter should know" placeholderTextColor={colors.textMuted} style={[styles.input, styles.multiLineInput]} textAlignVertical="top" value={petDetails} />
          <ErrorText message={errors.petDetails} />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}><Text style={styles.stepText}>2</Text></View>
          <Text style={styles.sectionTitle}>When do you need care?</Text>
        </View>
        <Text style={styles.helper}>Enter the first and last day, even for a longer stay.</Text>
        <View style={styles.dateRow}>
          <View style={styles.dateField}>
            <Text style={styles.label}>Start date</Text>
            <TextInput accessibilityLabel="Care start date" autoComplete="off" keyboardType="number-pad" maxLength={10} onChangeText={(value) => { setStartDate(formatDateInput(value)); clearError("startDate"); }} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textMuted} style={styles.input} value={startDate} />
            <ErrorText message={errors.startDate} />
          </View>
          <View style={styles.dateField}>
            <Text style={styles.label}>End date</Text>
            <TextInput accessibilityLabel="Care end date" autoComplete="off" keyboardType="number-pad" maxLength={10} onChangeText={(value) => { setEndDate(formatDateInput(value)); clearError("endDate"); }} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textMuted} style={styles.input} value={endDate} />
            <ErrorText message={errors.endDate} />
          </View>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Preferred time <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput accessibilityLabel="Preferred care time" onChangeText={(value) => { setTimePreference(value); clearError("timePreference"); }} placeholder="e.g. Morning drop-off or 9 AM visit" placeholderTextColor={colors.textMuted} style={styles.input} value={timePreference} />
          <ErrorText message={errors.timePreference} />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.stepMark}><Text style={styles.stepText}>3</Text></View>
          <Text style={styles.sectionTitle}>Anything else to share?</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Care notes <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput accessibilityLabel="Care notes" multiline onChangeText={(value) => { setCareNotes(value); clearError("careNotes"); }} placeholder="Daily routine, feeding, medication, or other needs" placeholderTextColor={colors.textMuted} style={[styles.input, styles.multiLineInput]} textAlignVertical="top" value={careNotes} />
          <ErrorText message={errors.careNotes} />
        </View>
        {sitter.introAvailable && (
          <Pressable accessibilityLabel="I would like a meet-and-greet first" accessibilityRole="switch" accessibilityState={{ checked: introPreferred }} onPress={() => setIntroPreferred((preferred) => !preferred)} style={styles.introRow}>
            <Ionicons name={introPreferred ? "checkbox" : "square-outline"} size={24} color={colors.primary} />
            <View style={styles.introCopy}>
              <Text style={styles.introTitle}>Meet-and-greet first</Text>
              <Text style={styles.helper}>A chance to talk through routines and see how your pets get along.</Text>
            </View>
          </Pressable>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Verification and communication</Text>
        <View style={styles.localNote}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
          <Text style={styles.localNoteText}>Sitter identity verification is not available yet. Ask for an introduction before confirming care.</Text>
        </View>
        <View style={styles.localNote}>
          <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primary} />
          <Text style={styles.localNoteText}>In-app chat is coming later. This form does not send a chat message.</Text>
        </View>
      </View>

      <View style={styles.saveSection}>
        <View style={styles.localNote}>
          <Ionicons name="document-text-outline" size={20} color={colors.primary} />
          <Text style={styles.localNoteText}>This request stays on this device until live delivery is connected. You can review its status in Bookings.</Text>
        </View>
        {storageError && (
          <View style={styles.storageError}>
            <ErrorText message={storageError} />
            <Pressable accessibilityRole="button" onPress={() => { void retryLoad(); }} style={styles.retryButton}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        )}
        {availabilityError && (
          <View style={styles.storageError}>
            <ErrorText message={availabilityError} />
            <Pressable accessibilityRole="button" onPress={() => { void retryAvailability(); }} style={styles.retryButton}>
              <Text style={styles.retryText}>Retry availability</Text>
            </Pressable>
          </View>
        )}
        {saveError && <ErrorText message={saveError} />}
        <PrimaryButton label={isSaving ? "Recording request…" : "Request booking"} disabled={!isReady || !availabilityReady || isSaving} onPress={() => { void handleSave(); }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl, marginTop: spacing.xl },
  section: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card, padding: layout.cardPadding, gap: spacing.lg },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  stepMark: { width: 30, height: 30, borderRadius: radius.pill, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  stepText: { color: colors.textOnSecondary, fontFamily: fontFamily.extrabold, fontSize: fontSize.sm },
  sectionTitle: { flex: 1, color: colors.text, fontFamily: fontFamily.extrabold, fontSize: fontSize.lg },
  field: { gap: spacing.sm },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: fontSize.sm },
  optional: { color: colors.textMuted, fontFamily: fontFamily.regular },
  helper: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: fontSize.sm, lineHeight: 20 },
  input: { minHeight: layout.controlHeight, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, backgroundColor: colors.background, color: colors.text, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontFamily: fontFamily.regular, fontSize: fontSize.sm },
  multiLineInput: { minHeight: 88 },
  select: { minHeight: layout.controlHeight, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, backgroundColor: colors.background, paddingHorizontal: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  selectText: { flex: 1, color: colors.text, fontFamily: fontFamily.regular, fontSize: fontSize.sm },
  options: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, backgroundColor: colors.surface, overflow: "hidden" },
  option: { minHeight: layout.minimumTouchTarget, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  optionText: { color: colors.text, fontFamily: fontFamily.regular, fontSize: fontSize.sm },
  petCounter: { alignSelf: "flex-start", minHeight: layout.controlHeight, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.input, overflow: "hidden", backgroundColor: colors.background },
  counterButton: { width: layout.controlHeight, height: layout.controlHeight, alignItems: "center", justifyContent: "center" },
  count: { minWidth: 40, color: colors.text, fontFamily: fontFamily.extrabold, fontSize: fontSize.body, textAlign: "center" },
  dateRow: { flexDirection: "row", gap: spacing.md },
  dateField: { flex: 1, minWidth: 0, gap: spacing.sm },
  introRow: { minHeight: layout.minimumTouchTarget, flexDirection: "row", gap: spacing.md, alignItems: "flex-start", paddingVertical: spacing.xs },
  introCopy: { flex: 1, gap: spacing.xs },
  introTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: fontSize.sm },
  saveSection: { gap: spacing.md },
  localNote: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, backgroundColor: colors.primarySoft, borderRadius: radius.input, padding: spacing.md },
  localNoteText: { flex: 1, color: colors.text, fontFamily: fontFamily.regular, fontSize: fontSize.sm, lineHeight: 20 },
  storageError: { gap: spacing.sm },
  retryButton: { alignSelf: "flex-start", minHeight: layout.minimumTouchTarget, justifyContent: "center" },
  retryText: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: fontSize.sm },
  errorText: { color: colors.error, fontFamily: fontFamily.regular, fontSize: fontSize.xs, lineHeight: 18 },
});
