import { RoleGate } from "@/features/roles/RoleGate";
import { SitterHomeScreen } from "@/features/sitterWorkspace/SitterHomeScreen";

export default function SitterHomeRoute() {
  return (
    <RoleGate forRole="sitter">
      <SitterHomeScreen />
    </RoleGate>
  );
}
