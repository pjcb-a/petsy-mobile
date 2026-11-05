import { useLocalSearchParams } from "expo-router";

import { BrowseGate } from "@/features/roles/BrowseGate";
import { SitterProfileScreen } from "@/features/sitters/SitterProfileScreen";

export default function SitterRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <BrowseGate>
      <SitterProfileScreen sitterId={id} />
    </BrowseGate>
  );
}
