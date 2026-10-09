import { useLocalSearchParams } from "expo-router";

import { DiscoverScreen } from "@/features/sitters/DiscoverScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function SittersRoute() {
  const { care } = useLocalSearchParams<{ care?: string }>();
  return <RoleGate forRole="owner"><DiscoverScreen key={care ?? "all"} initialCare={care} /></RoleGate>;
}
