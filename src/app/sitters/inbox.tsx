import { RoleGate } from "@/features/roles/RoleGate";
import { SitterInboxScreen } from "@/features/sitterWorkspace/SitterInboxScreen";
import { useRole } from "@/features/roles/RoleStore";
import { Screen } from "@/components/ui/Screen";
import { Text } from "react-native";
import { colors, fontFamily } from "@/styles/global";

export default function SitterInboxRoute() {
  const { providerPublicEligible } = useRole();
  return (
    <RoleGate forRole="sitter">
      {providerPublicEligible ? <SitterInboxScreen /> :
        <Screen bottomNavigation><Text style={{ color: colors.text, fontFamily: fontFamily.bold }}>
          New booking requests are unavailable until public listing and booking eligibility are approved.
        </Text></Screen>}
    </RoleGate>
  );
}
