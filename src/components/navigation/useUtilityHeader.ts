import { useRoute } from "expo-router";

import { useAuth } from "@/features/auth/AuthStore";
import { useRole, type AppRole } from "@/features/roles/RoleStore";

const routesWithoutUtilityHeader = new Set([
  "about", "auth/callback", "choose-role", "setup-profile", "sign-in", "sign-up",
]);

export function hasUtilityHeader(
  userId: string | undefined,
  accountId: string | null,
  role: AppRole | null,
  routeName: string,
) {
  return Boolean(userId && accountId && role && !routesWithoutUtilityHeader.has(routeName));
}

export function useUtilityHeaderVisible() {
  const { user } = useAuth();
  const { accountId, role } = useRole();
  const route = useRoute();
  return hasUtilityHeader(user?.id, accountId, role, route.name);
}

export function useScreenSafeAreaEdges() {
  return useUtilityHeaderVisible() ? (["bottom"] as const) : (["top", "bottom"] as const);
}
