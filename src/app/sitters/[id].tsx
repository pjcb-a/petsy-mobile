import { useLocalSearchParams } from "expo-router";

import { SitterProfileScreen } from "@/features/sitters/SitterProfileScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function SitterRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <RoleGate forRole="owner"><SitterProfileScreen sitterId={id} /></RoleGate>;
}
