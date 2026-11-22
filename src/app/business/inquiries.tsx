import { BusinessInquiriesScreen } from "@/features/businesses/BusinessInquiriesScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function BusinessInquiriesRoute() {
  return <RoleGate forRole="pet-business"><BusinessInquiriesScreen mode="business" /></RoleGate>;
}
