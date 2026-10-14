import { useLocalSearchParams } from "expo-router";

import { RoleGate } from "@/features/roles/RoleGate";
import { SitterProfileScreen } from "@/features/sitters/SitterProfileScreen";

export default function SitterRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <RoleGate forRole="owner">
      <SitterProfileScreen sitterId={id} />
    </RoleGate>
  );
}
