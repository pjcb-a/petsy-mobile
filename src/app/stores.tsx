import { StoresScreen } from "@/features/businesses/StoresScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function StoresRoute() {
  return (
    <RoleGate forRole="owner">
      <StoresScreen />
    </RoleGate>
  );
}
