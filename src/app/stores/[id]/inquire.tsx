import { useLocalSearchParams } from "expo-router";

import { BusinessInquiryFormScreen } from "@/features/businesses/BusinessInquiryFormScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BusinessInquiryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RoleGate forRole="owner" intent={{ inquiryBusinessId: id }} requireComplete><BusinessInquiryFormScreen businessId={id} /></RoleGate>;
}
