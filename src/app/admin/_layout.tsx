import { Stack } from "expo-router";

import { AdminProvider } from "@/features/admin/AdminStore";
import { RoleGate } from "@/features/roles/RoleGate";

export default function AdminLayout() {
  return <RoleGate forRole="admin"><AdminProvider>
    <Stack screenOptions={{ headerShown: false }} />
  </AdminProvider></RoleGate>;
}
