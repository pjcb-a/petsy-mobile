import type { Session, User } from "@supabase/supabase-js";
import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState, Platform } from "react-native";

import { backendConfigurationError, isBackendConfigured } from "@/lib/backendConfig";
import { getSupabase } from "@/lib/supabase";

type AuthValue = {
  user: User | null;
  isReady: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isReady, setIsReady] = useState(!isBackendConfigured);
  const [error, setError] = useState<string | null>(backendConfigurationError);

  useEffect(() => {
    if (!isBackendConfigured) return;
    let active = true;
    const supabase = getSupabase();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) setSession(next);
    });
    const appState = Platform.OS === "web" ? null : AppState.addEventListener("change", (state) => {
      if (state === "active") supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    void supabase.auth.getSession().then(
      ({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError("Your session could not be loaded. Please try signing in.");
        setSession(data.session);
        setIsReady(true);
      },
      () => {
        if (!active) return;
        setError("Your session could not be loaded. Please try signing in.");
        setIsReady(true);
      },
    );
    return () => {
      active = false;
      appState?.remove();
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error: signInError } = await getSupabase().auth.signInWithPassword({ email, password });
    if (signInError) throw new Error(signInError.message);
    setSession(data.session);
    setError(null);
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { data, error: signUpError } = await getSupabase().auth.signUp({ email, password });
    if (signUpError) throw new Error(signUpError.message);
    if (data.session) setSession(data.session);
    setError(null);
    return data.session !== null;
  }, []);

  const signOut = useCallback(async () => {
    const { error: signOutError } = await getSupabase().auth.signOut();
    if (signOutError) throw new Error(signOutError.message);
    setSession(null);
  }, []);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    isReady,
    error,
    signIn,
    signUp,
    signOut,
  }), [session, isReady, error, signIn, signUp, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}
