import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { BookingSchedulePicker, bookingScheduleError } from "@/features/bookings/BookingSchedulePicker";
import { useBookings, type Booking, type BookingQuote, type BookingSchedule } from "@/features/bookings/BookingStore";
import { formatPeso } from "@/features/sitters/model";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

function pesosToCentavos(value: string) {
  const text = value.trim();
  if (!/^\d+(\.\d{0,2})?$/.test(text)) return null;
  const amount = Math.round(Number(text) * 100);
  return Number.isSafeInteger(amount) ? amount : null;
}

export function InboxQuoteEditor({ booking, latestQuote, onSent, onCancel }: {
  booking: Booking;
  latestQuote?: BookingQuote;
  onSent: (quote: BookingQuote) => void;
  onCancel: () => void;
}) {
  const { createBookingQuote } = useBookings();
  const priorAdjustment = latestQuote?.lineItems.findLast((line) => line.kind === "custom" || line.kind === "discount");
  const priorServiceTotal = latestQuote?.lineItems.find((line) => line.kind === "service" && line.label === booking.serviceName);
  const suggestedSchedule = latestQuote?.responses?.at(-1)?.proposedSchedule;
  const [schedule, setSchedule] = useState<BookingSchedule>(() => suggestedSchedule ?? latestQuote?.schedule ?? {
    dates: booking.dates, timePreference: booking.timePreference, timePreferences: booking.timePreferences,
    checkOutTime: booking.checkOutTime, durationMinutes: booking.serviceDurationMinutes ?? 60,
  });
  const [serviceTotal, setServiceTotal] = useState(priorServiceTotal ? String(priorServiceTotal.amountCentavos / 100) : "");
  const [adjustmentKind, setAdjustmentKind] = useState<"custom" | "discount" | null>(
    priorAdjustment ? priorAdjustment.kind === "discount" ? "discount" : "custom" : null);
  const [extraLabel, setExtraLabel] = useState(priorAdjustment?.label ?? "");
  const [extraAmount, setExtraAmount] = useState(priorAdjustment ? String(priorAdjustment.amountCentavos / 100) : "");
  const [note, setNote] = useState(latestQuote?.explanation ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  const snapshot = booking.pricingSnapshot;
  const needsServiceTotal = !snapshot?.lines.length && (booking.serviceUnit === "pet" || booking.servicePrice === undefined || !!snapshot);
  const serviceCentavos = pesosToCentavos(serviceTotal);
  const extraCentavos = pesosToCentavos(extraAmount);
  const dateCount = schedule.dates.length;
  const originalDateCount = Math.max(1, snapshot?.dates.length ?? booking.dates.length);
  const lineItems: BookingQuote["lineItems"] = (snapshot?.lines ?? []).map((line) => {
    const dateBased = line.basis.some((unit) => unit === "visit" || unit === "day" || unit === "night") ||
      (line.kind !== "add_on" && line.basis.includes("hour"));
    const multiplier = dateBased ? dateCount / originalDateCount : 1;
    return {
      kind: line.kind === "size" ? "size" : line.kind === "add_on" ? "add_on" : "service",
      label: line.label, amountCentavos: Math.round(line.amountCentavos * multiplier),
      quantity: line.quantityNumerator / line.quantityDenominator * multiplier, unit: line.basis.join(" + "),
    };
  });
  if (needsServiceTotal && serviceCentavos !== null)
    lineItems.push({ kind: "service", label: booking.serviceName, amountCentavos: serviceCentavos });
  else if (!needsServiceTotal && !lineItems.length && booking.servicePrice !== undefined)
    lineItems.push({ kind: "service", label: `${booking.serviceName} · provider rate`,
      amountCentavos: Math.round(booking.servicePrice * 100) * dateCount, quantity: dateCount, unit: booking.serviceUnit ?? "service" });
  if (adjustmentKind && extraLabel.trim() && extraCentavos !== null)
    lineItems.push({ kind: adjustmentKind, label: extraLabel.trim(), amountCentavos: extraCentavos });
  const total = lineItems.reduce((sum, line) => sum + (line.kind === "discount" ? -line.amountCentavos : line.amountCentavos), 0);

  async function sendQuote() {
    if (sending.current) return;
    const scheduleError = bookingScheduleError(schedule, !!booking.overnightStay);
    if (scheduleError) { setError(scheduleError); return; }
    if (needsServiceTotal && serviceCentavos === null) { setError("Enter a service total in pesos."); return; }
    if (adjustmentKind && (!extraLabel.trim() || extraCentavos === null)) {
      setError("Enter a description and amount for the adjustment, or remove it.");
      return;
    }
    if (!lineItems.length || !Number.isSafeInteger(total) || total < 0) { setError("Enter a valid quotation total."); return; }
    sending.current = true;
    setError(null);
    setBusy(true);
    try {
      onSent(await createBookingQuote(booking.id, { schedule, lineItems, explanation: note.trim() }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Quotation could not be sent.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return <View style={styles.editor}>
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Proposed schedule</Text>
      <BookingSchedulePicker schedule={schedule} overnight={!!booking.overnightStay} disabled={busy} onChange={setSchedule} />
    </View>
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Pricing</Text>
      {needsServiceTotal ? <>
        <Text style={styles.label}>Service total (PHP)</Text>
        <Text style={styles.help}>Enter the total for all selected dates and pets.</Text>
        <TextInput accessibilityLabel="Service total in pesos" value={serviceTotal} onChangeText={setServiceTotal}
          keyboardType="decimal-pad" editable={!busy} placeholder="0.00" style={styles.input} />
      </> : null}
      {adjustmentKind ? <View style={styles.section}>
        <View style={styles.row}>
          {(["custom", "discount"] as const).map((kind) => <Pressable key={kind} accessibilityRole="button"
            accessibilityState={{ selected: adjustmentKind === kind }} disabled={busy} onPress={() => setAdjustmentKind(kind)}
            style={[styles.option, adjustmentKind === kind && styles.optionSelected]}>
            <Text style={styles.label}>{kind === "custom" ? "Charge" : "Discount"}</Text>
          </Pressable>)}
        </View>
        <TextInput accessibilityLabel="Adjustment description" value={extraLabel} onChangeText={setExtraLabel}
          maxLength={120} editable={!busy} placeholder="Description" style={styles.input} />
        <TextInput accessibilityLabel="Adjustment amount in pesos" value={extraAmount} onChangeText={setExtraAmount}
          keyboardType="decimal-pad" editable={!busy} placeholder="Amount (PHP)" style={styles.input} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setAdjustmentKind(null)} style={styles.textButton}>
          <Text style={styles.link}>Remove adjustment</Text>
        </Pressable>
      </View> : <Pressable accessibilityRole="button" disabled={busy} onPress={() => setAdjustmentKind("custom")} style={styles.textButton}>
        <Text style={styles.link}>Add a charge or discount</Text>
      </Pressable>}
      {lineItems.length ? <View style={styles.totals}>
        {lineItems.map((line, index) => <View key={`${line.label}-${index}`} style={styles.line}>
          <Text style={styles.lineLabel}>{line.label}</Text>
          <Text style={styles.label}>{line.kind === "discount" ? "−" : ""}{formatPeso(line.amountCentavos / 100)}</Text>
        </View>)}
        <View style={styles.line}><Text style={styles.heading}>Quote total</Text><Text style={styles.heading}>{formatPeso(total / 100)}</Text></View>
      </View> : null}
    </View>
    <View style={styles.section}>
      <Text style={styles.label}>Note for the owner (optional)</Text>
      <TextInput accessibilityLabel="Note for the owner" value={note} onChangeText={setNote} multiline maxLength={1000}
        editable={!busy} placeholder="Explain any schedule or price changes" style={[styles.input, styles.note]} />
    </View>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <PrimaryButton label={busy ? "Sending quotation…" : latestQuote ? "Send revised quotation" : "Send quotation"}
      onPress={() => { void sendQuote(); }} busy={busy} />
    <Pressable accessibilityRole="button" disabled={busy} onPress={onCancel} style={styles.textButton}>
      <Text style={styles.link}>Cancel editing</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  editor: { gap: spacing.lg },
  section: { gap: spacing.sm },
  heading: { color: colors.text, fontFamily: fontFamily.extrabold, fontSize: 16 },
  label: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  input: { minHeight: 48, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: 1,
    borderColor: colors.borderStrong, borderRadius: radius.input, backgroundColor: colors.surface,
    color: colors.text, fontFamily: fontFamily.regular, fontSize: 16 },
  note: { minHeight: 84, textAlignVertical: "top" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  option: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.md, borderWidth: 1,
    borderColor: colors.borderStrong, borderRadius: radius.pill, backgroundColor: colors.surface },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  totals: { gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surfaceMuted, borderRadius: radius.input },
  line: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  lineLabel: { flex: 1, color: colors.text, fontFamily: fontFamily.regular, fontSize: 14 },
  textButton: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.xs },
  link: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
  error: { color: colors.error, fontFamily: fontFamily.bold, fontSize: 14 },
});
