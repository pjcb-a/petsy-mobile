import { BusinessHomeScreen } from "@/features/businesses/BusinessHomeScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BusinessHomeRoute() {
  return (
    <RoleGate forRole="pet-business">
      <BusinessHomeScreen />
    </RoleGate>
  );
}
