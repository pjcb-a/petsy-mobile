import { PetManagementScreen } from "@/features/profiles/PetManagementScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function PetsRoute() {
  return <RoleGate forRole="owner"><PetManagementScreen /></RoleGate>;
}
