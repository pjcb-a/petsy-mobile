import { useLocalSearchParams } from "expo-router";

import { BusinessDetailsScreen } from "@/features/businesses/BusinessDetailsScreen";

export default function BusinessDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BusinessDetailsScreen businessId={id} />;
}
