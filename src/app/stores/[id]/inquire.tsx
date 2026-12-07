import { useLocalSearchParams } from "expo-router";

import { BusinessDetailsScreen } from "@/features/businesses/BusinessDetailsScreen";

export default function BusinessInquiryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BusinessDetailsScreen businessId={id} />;
}
