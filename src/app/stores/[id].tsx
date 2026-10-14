import { useLocalSearchParams } from "expo-router";

import { BusinessDetailsScreen } from "@/features/businesses/BusinessDetailsScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BusinessDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <RoleGate forRole="owner">
      <BusinessDetailsScreen businessId={id} />
    </RoleGate>
  );
}
