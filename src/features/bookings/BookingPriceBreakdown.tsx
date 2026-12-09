import { StyleSheet, Text, View } from "react-native";

import { bookingQuoteLineLabel, type Booking } from "./BookingStore";
import { formatPeso } from "@/features/sitters/model";
import { colors, fontFamily, spacing } from "@/styles/global";

export function BookingPriceBreakdown({ booking, confirmedOnly = false }: { booking: Booking; confirmedOnly?: boolean }) {
  const snapshot = confirmedOnly ? undefined : booking.pricingSnapshot;
  if (!snapshot && !booking.acceptedQuotation) return null;
  return <View style={styles.wrap}>
    {snapshot ? <>
    <Text style={styles.heading}>{booking.status === "pending" ? "Submitted estimate" :
      booking.status === "accepted" || booking.status === "completed" ? "Accepted booking · submitted price snapshot" :
        "Recorded price snapshot"}</Text>
    <Text style={styles.text}>{snapshot.dates.length} care {snapshot.dates.length === 1 ? "date" : "dates"}
      {snapshot.duration ? ` · ${snapshot.duration.value} ${snapshot.duration.unit}` : ""}</Text>
    {snapshot.pets.map((pet, index) => <Text key={pet.id} style={styles.text}>
      {booking.pets[index]?.name ?? "Pet"}: {pet.weightKg === null ? "weight unknown" : `${pet.weightKg} kg`}
      {pet.classification ? ` · ${pet.classification}` : ""}
      {pet.sizeSurchargeCentavos !== null ?
        ` · size fee ${formatPeso(pet.sizeSurchargeCentavos / 100)}` : ""}
    </Text>)}
    {snapshot.lines.map((line, index) => <View key={`${line.kind}-${line.id}-${index}`} style={styles.line}>
      <View style={styles.lineTop}>
        <Text style={styles.lineLabel}>{line.label}</Text>
        <Text style={styles.lineAmount}>{formatPeso(line.amountCentavos / 100)}</Text>
      </View>
      <Text style={styles.text}>{formatPeso(line.rateCentavos / 100)} × {line.quantityNumerator / line.quantityDenominator}
        {` ${line.basis.join(" + ")}`}</Text>
    </View>)}
    <Text style={styles.total}>{booking.status === "pending" ? "Submitted estimate" : "Initial estimate"}: {snapshot.totalCentavos === null ? "Provider quotation required"
      : formatPeso(snapshot.totalCentavos / 100)}</Text>
    </> : null}
    {booking.acceptedQuotation ? <View style={styles.acceptedQuote}>
      <Text style={styles.heading}>Accepted quotation · version {booking.acceptedQuotation.version}</Text>
      {booking.acceptedQuotation.lineItems.map((line, index) => <View key={`${booking.acceptedQuotation!.quoteId}-${index}`} style={styles.line}>
        <View style={styles.lineTop}>
          <Text style={styles.lineLabel}>{bookingQuoteLineLabel(line)}</Text>
        <Text style={styles.lineAmount}>{line.kind === "discount" ? "−" : ""}{formatPeso(line.amountCentavos / 100)}</Text>
        </View>
        {line.explanation ? <Text style={styles.text}>{line.explanation}</Text> : null}
      </View>)}
      <Text style={styles.total}>Accepted quotation total: {formatPeso(booking.acceptedQuotation.totalCentavos / 100)}</Text>
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, paddingTop: spacing.sm },
  acceptedQuote: { gap: spacing.xs, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  heading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  text: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13 },
  line: { gap: spacing.xs, paddingVertical: spacing.xs },
  lineTop: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: spacing.sm },
  lineLabel: { flex: 1, minWidth: 120, color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  lineAmount: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 13 },
  total: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
});
