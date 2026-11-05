import { useLocalSearchParams } from "expo-router";

import { BusinessDetailsScreen } from "@/features/businesses/BusinessDetailsScreen";
import { BrowseGate } from "@/features/roles/BrowseGate";

export default function BusinessDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <BrowseGate>
      <BusinessDetailsScreen businessId={id} />
    </BrowseGate>
  );
}
