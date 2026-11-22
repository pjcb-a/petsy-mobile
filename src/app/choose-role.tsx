import { RequireAuth } from "@/features/auth/RequireAuth";
import { RoleChoiceScreen } from "@/features/roles/RoleChoiceScreen";

export default function ChooseRoleRoute() {
  return <RequireAuth><RoleChoiceScreen /></RequireAuth>;
}
