import { RoleGate } from "@/features/roles/RoleGate";
import { SitterInboxScreen } from "@/features/sitterWorkspace/SitterInboxScreen";

export default function SitterInboxRoute() {
  return (
    <RoleGate forRole="sitter">
      <SitterInboxScreen />
    </RoleGate>
  );
}
