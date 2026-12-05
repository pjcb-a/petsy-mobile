import { Redirect, type Href } from "expo-router";
import type { PropsWithChildren } from "react";

import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";

import { useAuth } from "./AuthStore";

export function RequireGuest({ children, authenticatedHref }: PropsWithChildren<{ authenticatedHref: Href }>) {
  const { user, isReady } = useAuth();

  if (!isReady) return <Screen><LoadingState label="Checking your session…" /></Screen>;
  if (user) return <Redirect href={authenticatedHref} />;
  return children;
}
