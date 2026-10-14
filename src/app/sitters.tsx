import { useLocalSearchParams } from "expo-router";

import { RoleGate } from "@/features/roles/RoleGate";
import { DiscoverScreen } from "@/features/sitters/DiscoverScreen";

export default function SittersRoute() {
  const { care } = useLocalSearchParams<{ care?: string }>();
  return (
    <RoleGate forRole="owner">
      <DiscoverScreen key={care ?? "all"} initialCare={care} />
    </RoleGate>
  );
}
