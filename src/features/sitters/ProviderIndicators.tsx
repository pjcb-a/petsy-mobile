import { StyleSheet, Text, View } from "react-native";

import { colors, fontFamily, radius, spacing } from "@/styles/global";

import type { Sitter } from "./model";

export function providerClassificationLabel(classification: Sitter["providerClassification"]): string {
  return classification === "organization" ? "Pet Sitting Organization"
    : classification === "independent" ? "Independent Pet Sitter" : "Pet Sitter";
}

export function ProviderIndicators({ sitter }: { sitter: Sitter }) {
  const classification = providerClassificationLabel(sitter.providerClassification);
  return <View style={styles.row} accessible accessibilityLabel={[
    classification,
    sitter.verificationStatus === "verified" ? "Verified provider" : null,
    sitter.partnershipStatus === "active_partner" ? "Official Petsy Partner" : null,
  ].filter(Boolean).join(", ")}>
    <Text style={styles.classification}>{classification}</Text>
    {sitter.verificationStatus === "verified"
      ? <Text style={styles.verified}>Verified</Text> : null}
    {sitter.partnershipStatus === "active_partner"
      ? <Text style={styles.partner}>Official Petsy Partner</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs },
  classification: { color: colors.primary, fontFamily: fontFamily.extrabold, fontSize: 11 },
  verified: { color: colors.success, fontFamily: fontFamily.bold, fontSize: 11,
    borderRadius: radius.pill, backgroundColor: colors.successSoft, paddingHorizontal: 8, paddingVertical: 3 },
  partner: { color: colors.primary, fontFamily: fontFamily.bold, fontSize: 11,
    borderRadius: radius.pill, backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 3 },
});
