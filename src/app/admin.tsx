import { AdminStatusScreen } from "@/features/roles/AdminStatusScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function AdminRoute() {
  return <RoleGate forRole="admin"><AdminStatusScreen /></RoleGate>;
}
