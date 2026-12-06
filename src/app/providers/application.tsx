import { RequireAuth } from "@/features/auth/RequireAuth";
import { ProviderApplicationScreen } from "@/features/providers/ProviderApplicationScreen";

export default function ProviderApplicationRoute() {
  return <RequireAuth><ProviderApplicationScreen /></RequireAuth>;
}
