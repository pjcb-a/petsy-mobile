import { useLocalSearchParams } from "expo-router";

import { BrowseGate } from "@/features/roles/BrowseGate";
import { DiscoverScreen } from "@/features/sitters/DiscoverScreen";

export default function SittersRoute() {
  const { care } = useLocalSearchParams<{ care?: string }>();
  return (
    <BrowseGate>
      <DiscoverScreen key={care ?? "all"} initialCare={care} />
    </BrowseGate>
  );
}
