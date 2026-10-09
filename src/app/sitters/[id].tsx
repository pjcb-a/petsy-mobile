import { useLocalSearchParams } from "expo-router";

import { SitterProfileScreen } from "@/features/sitters/SitterProfileScreen";

export default function SitterRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <SitterProfileScreen sitterId={id} />;
}
