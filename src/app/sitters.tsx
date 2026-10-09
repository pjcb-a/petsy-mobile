import { useLocalSearchParams } from "expo-router";

import { DiscoverScreen } from "@/features/sitters/DiscoverScreen";

export default function SittersRoute() {
  const { care } = useLocalSearchParams<{ care?: string }>();
  return <DiscoverScreen key={care ?? "all"} initialCare={care} />;
}
