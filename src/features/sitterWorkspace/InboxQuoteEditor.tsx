import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { BookingSchedulePicker, bookingScheduleError } from "@/features/bookings/BookingSchedulePicker";
import { bookingQuoteLineLabel, useBookings, type Booking, type BookingQuote, type BookingSchedule } from "@/features/bookings/BookingStore";
import { formatPeso } from "@/features/sitters/model";
import { colors, fontFamily, radius, spacing } from "@/styles/global";

function pesosToCentavos(value: string) {
  const text = value.trim();
  if (!/^\d+(\.\d{0,2})?$/.test(text)) return null;
  const amount = Math.round(Number(text) * 100);
  return Number.isSafeInteger(amount) ? amount : null;
}

function percentageToBasisPoints(value: string) {
  const text = value.trim();
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  const basisPoints = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isInteger(basisPoints) && basisPoints >= 1 && basisPoints <= 10000 ? basisPoints : null;
}

function percentageDiscountCentavos(chargeSubtotal: number | null, basisPoints: number | null) {
  if (!Number.isSafeInteger(chargeSubtotal) || chargeSubtotal === null || basisPoints === null) return null;
  return Number((BigInt(chargeSubtotal) * BigInt(basisPoints) + 5000n) / 10000n);
}

export function InboxQuoteEditor({ booking, latestQuote, onSent, onCancel }: {
  booking: Booking;
  latestQuote?: BookingQuote;
  onSent: (quote: BookingQuote) => void;
  onCancel: () => void;
}) {
  const { createBookingQuote } = useBookings();
  const priorCharge = latestQuote?.lineItems.findLast((line) => line.kind === "custom");
  const priorDiscount = latestQuote?.lineItems.findLast((line) => line.kind === "discount");
  const priorServiceTotal = latestQuote?.lineItems.find((line) => line.kind === "service" && line.label === booking.serviceName);
  const suggestedSchedule = latestQuote?.responses?.at(-1)?.proposedSchedule;
  const [schedule, setSchedule] = useState<BookingSchedule>(() => suggestedSchedule ?? latestQuote?.schedule ?? {
    dates: booking.dates, timePreference: booking.timePreference, timePreferences: booking.timePreferences,
    checkOutTime: booking.checkOutTime, durationMinutes: booking.serviceDurationMinutes ?? 60,
  });
  const [serviceTotal, setServiceTotal] = useState(priorServiceTotal ? String(priorServiceTotal.amountCentavos / 100) : "");
  const [includeCharge, setIncludeCharge] = useState(Boolean(priorCharge));
  const [chargeLabel, setChargeLabel] = useState(priorCharge?.label ?? "");
  const [chargeAmount, setChargeAmount] = useState(priorCharge ? String(priorCharge.amountCentavos / 100) : "");
  const [includeDiscount, setIncludeDiscount] = useState(Boolean(priorDiscount));
  const [discountLabel, setDiscountLabel] = useState(priorDiscount?.label ?? "Discount");
  const [discountMethod, setDiscountMethod] = useState<"flat" | "percentage">(priorDiscount?.discountMethod ?? "flat");
  const [discountAmount, setDiscountAmount] = useState(
    priorDiscount && priorDiscount.discountMethod !== "percentage" ? String(priorDiscount.amountCentavos / 100) : "");
  const [discountPercentage, setDiscountPercentage] = useState(
    priorDiscount?.discountMethod === "percentage" && priorDiscount.discountPercentBasisPoints !== undefined
      ? String(priorDiscount.discountPercentBasisPoints / 100) : "");
  const [note, setNote] = useState(latestQuote?.explanation ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  const snapshot = booking.pricingSnapshot;
  const needsServiceTotal = !snapshot?.lines.length && (booking.serviceUnit === "pet" || booking.servicePrice === undefined || !!snapshot);
  const serviceCentavos = pesosToCentavos(serviceTotal);
  const chargeCentavos = pesosToCentavos(chargeAmount);
  const flatDiscountCentavos = pesosToCentavos(discountAmount);
  const discountPercentBasisPoints = percentageToBasisPoints(discountPercentage);
  const dateCount = schedule.dates.length;
  const originalDateCount = Math.max(1, snapshot?.dates.length ?? booking.dates.length);
  const chargeItems: BookingQuote["lineItems"] = (snapshot?.lines ?? []).map((line) => {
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
    chargeItems.push({ kind: "service", label: booking.serviceName, amountCentavos: serviceCentavos });
  else if (!needsServiceTotal && !chargeItems.length && booking.servicePrice !== undefined)
    chargeItems.push({ kind: "service", label: `${booking.serviceName} · provider rate`,
      amountCentavos: Math.round(booking.servicePrice * 100) * dateCount, quantity: dateCount, unit: booking.serviceUnit ?? "service" });
  if (includeCharge && chargeLabel.trim() && chargeCentavos !== null)
    chargeItems.push({ kind: "custom", label: chargeLabel.trim(), amountCentavos: chargeCentavos });
  const chargeSubtotal = chargeItems.reduce((sum, line) => sum + line.amountCentavos, 0);
  const chargeSubtotalSafe = Number.isSafeInteger(chargeSubtotal) ? chargeSubtotal : null;
  const discountCentavos = discountMethod === "percentage"
    ? percentageDiscountCentavos(chargeSubtotalSafe, discountPercentBasisPoints) : flatDiscountCentavos;
  const lineItems: BookingQuote["lineItems"] = [...chargeItems];
  if (includeDiscount && discountLabel.trim() && discountCentavos !== null)
    lineItems.push({ kind: "discount", label: discountLabel.trim(), amountCentavos: discountCentavos,
      discountMethod, ...(discountMethod === "percentage" && discountPercentBasisPoints !== null
        ? { discountPercentBasisPoints } : {}) });
  const total = lineItems.reduce((sum, line) => sum + (line.kind === "discount" ? -line.amountCentavos : line.amountCentavos), 0);

  async function sendQuote() {
    if (sending.current) return;
    const scheduleError = bookingScheduleError(schedule, !!booking.overnightStay);
    if (scheduleError) { setError(scheduleError); return; }
    if (needsServiceTotal && serviceCentavos === null) { setError("Enter a service total in pesos."); return; }
    if (includeCharge && (!chargeLabel.trim() || chargeCentavos === null || chargeCentavos <= 0)) {
      setError("Enter a charge description and a positive amount.");
      return;
    }
    if (includeDiscount && !discountLabel.trim()) {
      setError("Enter a description for the discount.");
      return;
    }
    if (includeDiscount && discountMethod === "flat" &&
        (flatDiscountCentavos === null || flatDiscountCentavos <= 0)) {
      setError("Enter a positive flat discount amount.");
      return;
    }
    if (includeDiscount && discountMethod === "percentage" &&
        (discountPercentBasisPoints === null || chargeSubtotalSafe === null || chargeSubtotalSafe <= 0 ||
          discountCentavos === null || discountCentavos <= 0)) {
      setError("Enter a percentage from 0.01% to 100% that produces a discount.");
      return;
    }
    if (includeDiscount && discountMethod === "flat" && chargeSubtotalSafe !== null &&
        flatDiscountCentavos !== null && flatDiscountCentavos > chargeSubtotalSafe) {
      setError("The discount cannot exceed the total charges.");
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
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: includeCharge }} disabled={busy}
          onPress={() => setIncludeCharge((included) => !included)} style={[styles.option, includeCharge && styles.optionSelected]}>
          <Text style={styles.label}>{includeCharge ? "Remove charge" : "Add a charge"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: includeDiscount }} disabled={busy}
          onPress={() => setIncludeDiscount((included) => !included)} style={[styles.option, includeDiscount && styles.optionSelected]}>
          <Text style={styles.label}>{includeDiscount ? "Remove discount" : "Add a discount"}</Text>
        </Pressable>
      </View>
      {includeCharge ? <View style={styles.section}>
        <Text style={styles.label}>Additional charge</Text>
        <TextInput accessibilityLabel="Charge description" value={chargeLabel} onChangeText={setChargeLabel}
          maxLength={120} editable={!busy} placeholder="Description" style={styles.input} />
        <TextInput accessibilityLabel="Charge amount in pesos" value={chargeAmount} onChangeText={setChargeAmount}
          keyboardType="decimal-pad" editable={!busy} placeholder="Amount (PHP)" style={styles.input} />
      </View> : null}
      {includeDiscount ? <View style={styles.section}>
        <Text style={styles.label}>Discount</Text>
        <View style={styles.row}>
          {(["flat", "percentage"] as const).map((method) => <Pressable key={method} accessibilityRole="button"
            accessibilityState={{ selected: discountMethod === method }} disabled={busy} onPress={() => setDiscountMethod(method)}
            style={[styles.option, discountMethod === method && styles.optionSelected]}>
            <Text style={styles.label}>{method === "flat" ? "Flat amount" : "Percentage"}</Text>
          </Pressable>)}
        </View>
        <TextInput accessibilityLabel="Discount description" value={discountLabel} onChangeText={setDiscountLabel}
          maxLength={120} editable={!busy} placeholder="Description" style={styles.input} />
        {discountMethod === "flat" ? <TextInput accessibilityLabel="Flat discount amount in pesos"
          value={discountAmount} onChangeText={setDiscountAmount} keyboardType="decimal-pad" editable={!busy}
          placeholder="Amount (PHP)" style={styles.input} /> : <>
          <TextInput accessibilityLabel="Discount percentage" value={discountPercentage} onChangeText={setDiscountPercentage}
            keyboardType="decimal-pad" maxLength={6} editable={!busy} placeholder="Percent (0–100)" style={styles.input} />
          <Text style={styles.help}>Calculated from the charges above, before this discount.</Text>
        </>}
      </View> : null}
      {lineItems.length ? <View style={styles.totals}>
        {lineItems.map((line, index) => <View key={`${line.label}-${index}`} style={styles.line}>
          <Text style={styles.lineLabel}>{bookingQuoteLineLabel(line)}</Text>
          <Text style={styles.label}>{line.kind === "discount" ? "−" : ""}{formatPeso(line.amountCentavos / 100)}</Text>
        </View>)}
        <View style={styles.line}><Text style={styles.heading}>Quote total</Text>
          <Text style={styles.heading}>{total < 0 ? "Discount exceeds charges" : formatPeso(total / 100)}</Text></View>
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
