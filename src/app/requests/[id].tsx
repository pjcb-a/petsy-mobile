import { useLocalSearchParams } from "expo-router";

import { CareRequestScreen } from "@/features/requests/CareRequestScreen";

export default function RequestRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <CareRequestScreen sitterId={id} />;
}
