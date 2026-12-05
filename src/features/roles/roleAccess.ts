import type { AppRole } from "./RoleStore";

type RoleAccessInput = {
  userId: string | undefined;
  accountId: string | null;
  role: AppRole | null;
  forRole: AppRole;
  isReady: boolean;
  error: string | null;
};

export function resolveRoleAccess({ userId, accountId, role, forRole, isReady, error }: RoleAccessInput) {
  if (!isReady) return "loading";
  if (error || !userId || !accountId || accountId !== userId) return "error";
  if (!role) return "choose-role";
  if (role !== forRole) return "forbidden";
  return "allowed";
}
