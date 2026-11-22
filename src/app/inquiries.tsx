import { BusinessInquiriesScreen } from "@/features/businesses/BusinessInquiriesScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function InquiriesRoute() {
  return <RoleGate forRole="owner"><BusinessInquiriesScreen mode="owner" /></RoleGate>;
}
