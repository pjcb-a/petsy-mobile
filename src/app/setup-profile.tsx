import { RequireAuth } from "@/features/auth/RequireAuth";
import { ProfileSetupScreen } from "@/features/profiles/ProfileSetupScreen";

export default function SetupProfileRoute() {
  return <RequireAuth><ProfileSetupScreen /></RequireAuth>;
}
