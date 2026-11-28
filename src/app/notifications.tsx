import { Redirect } from "expo-router";

import { NotificationsScreen } from "@/features/notifications/NotificationsScreen";
import { RoleGate } from "@/features/roles/RoleGate";
import { useRole } from "@/features/roles/RoleStore";

export default function NotificationsRoute() {
  const { role, isReady } = useRole();
  if (!isReady) return null;
  if (!role) return <Redirect href="/choose-role" />;
  return <RoleGate forRole={role}><NotificationsScreen /></RoleGate>;
}
