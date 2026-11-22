import { RequireAuth } from "@/features/auth/RequireAuth";
import { SettingsScreen } from "@/features/settings/SettingsScreen";

export default function SettingsRoute() {
  return <RequireAuth><SettingsScreen /></RequireAuth>;
}
