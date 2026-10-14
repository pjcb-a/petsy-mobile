import { RoleGate } from "@/features/roles/RoleGate";
import { SitterCalendarScreen } from "@/features/sitterWorkspace/SitterCalendarScreen";

export default function SitterCalendarRoute() {
  return (
    <RoleGate forRole="sitter">
      <SitterCalendarScreen />
    </RoleGate>
  );
}
