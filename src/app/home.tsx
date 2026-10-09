import { HomeScreen } from "@/features/home/HomeScreen";
import { RoleGate } from "@/features/roles/RoleGate";

export default function HomeRoute() {
  return <RoleGate forRole="owner"><HomeScreen /></RoleGate>;
}
