import { StyleSheet, Text, View } from "react-native";

import type { Booking } from "./BookingStore";
import { formatPeso } from "@/features/sitters/model";
import { colors, fontFamily, spacing } from "@/styles/global";

export function BookingPriceBreakdown({ booking }: { booking: Booking }) {
  const snapshot = booking.pricingSnapshot;
  if (!snapshot) return null;
  return <View style={styles.wrap}>
    <Text style={styles.heading}>Submitted price breakdown</Text>
    <Text style={styles.text}>{snapshot.dates.length} care {snapshot.dates.length === 1 ? "date" : "dates"}
      {snapshot.duration ? ` · ${snapshot.duration.value} ${snapshot.duration.unit}` : ""}</Text>
    {snapshot.pets.map((pet, index) => <Text key={pet.id} style={styles.text}>
      {booking.pets[index]?.name ?? "Pet"}: {pet.weightKg === null ? "weight unknown" : `${pet.weightKg} kg`}
      {pet.classification ? ` · ${pet.classification}` : ""}
      {pet.sizeSurchargeCentavos !== null ?
        ` · size fee ${formatPeso(pet.sizeSurchargeCentavos / 100)}` : ""}
    </Text>)}
    {snapshot.lines.map((line, index) => <Text key={`${line.kind}-${line.id}-${index}`} style={styles.text}>
      {line.label} · {formatPeso(line.rateCentavos / 100)} × {line.quantityNumerator / line.quantityDenominator}
      {` ${line.basis.join(" + ")}`} · {formatPeso(line.amountCentavos / 100)}
    </Text>)}
    <Text style={styles.total}>Estimate: {snapshot.totalCentavos === null ? "Provider quotation required"
      : formatPeso(snapshot.totalCentavos / 100)}</Text>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, paddingTop: spacing.sm },
  heading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 14 },
  text: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 13 },
  total: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 14 },
});
