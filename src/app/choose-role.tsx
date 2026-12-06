import { RequireAuth } from "@/features/auth/RequireAuth";
import { AccountResolutionScreen } from "@/features/roles/AccountResolutionScreen";

export default function ChooseRoleRoute() {
  return <RequireAuth><AccountResolutionScreen /></RequireAuth>;
}
