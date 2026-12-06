import { RoleGate } from "@/features/roles/RoleGate";
import { ServicesScreen } from "@/features/sitterWorkspace/ServicesScreen";

export default function SitterServicesRoute() {
  return <RoleGate forRole="sitter"><ServicesScreen /></RoleGate>;
}
