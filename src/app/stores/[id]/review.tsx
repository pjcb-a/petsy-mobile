import { useLocalSearchParams } from "expo-router";

import { BusinessReviewScreen } from "@/features/businesses/BusinessReviewScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BusinessReviewRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <RoleGate forRole="owner" requireComplete>
      <BusinessReviewScreen businessId={id} />
    </RoleGate>
  );
}
