import { useAuth } from "@/features/auth/AuthStore";
import { hasCompleteBusinessProfile } from "@/features/businesses/model";
import {
  hasCompleteOwnerProfile,
  hasCompleteSitterProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";

import { useRole, type AppRole } from "./RoleStore";

export type AccountStatus =
  | "initializing"
  | "visitor"
  | "invalid-session"
  | "unavailable"
  | "resolving-role"
  | "needs-role"
  | "resolving-profile"
  | "profile-error"
  | "needs-profile"
  | "authenticated";

export function useAccountState() {
  const { user, isReady: authReady, error: authError, sessionIssue } = useAuth();
  const { role, accountId, isReady: roleReady, error: roleError } = useRole();
  const { owner, sitter, business, isReady: profilesReady, error: profileError } = useProfiles();

  let status: AccountStatus;
  let activeRole: AppRole | null = null;
  let error: string | null = null;

  if (!authReady) status = "initializing";
  else if (!user && sessionIssue) {
    status = sessionIssue === "invalid" ? "invalid-session" : "unavailable";
    error = authError;
  } else if (!user) status = "visitor";
  else if (!roleReady) status = "resolving-role";
  else if (roleError || accountId !== user.id) {
    status = "unavailable";
    error = roleError ?? "Your account could not be loaded. Please try again.";
  } else if (!role) status = "needs-role";
  else {
    activeRole = role;
    if (!profilesReady && !profileError) status = "resolving-profile";
    else if (profileError) {
      status = "profile-error";
      error = profileError;
    } else {
      const complete = role === "owner"
        ? hasCompleteOwnerProfile(owner)
        : role === "sitter"
          ? hasCompleteSitterProfile(sitter)
          : hasCompleteBusinessProfile(business) && business?.ownerAccountId === accountId;
      status = complete ? "authenticated" : "needs-profile";
    }
  }

  const navigationMode: AppRole | "visitor" | null = activeRole ?? (status === "visitor" ? "visitor" : null);

  return {
    status,
    user: authReady ? user : null,
    role: activeRole,
    navigationMode,
    error,
  };
}
