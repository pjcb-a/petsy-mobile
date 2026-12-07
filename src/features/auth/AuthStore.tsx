import type { Session, User } from "@supabase/supabase-js";
import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState, Platform } from "react-native";

import { backendConfigurationError, isBackendConfigured } from "@/lib/backendConfig";
import { getSupabase } from "@/lib/supabase";
import type { Sitter } from "@/features/sitters/model";

import { getAuthCallbackParams, getAuthRedirectUrl } from "./authRedirect";

export type RegistrationKind = "pet_business_owner" | "pet_sitter";
export type SitterClassification = Sitter["providerClassification"];

type AuthValue = {
  user: User | null;
  isReady: boolean;
  error: string | null;
  sessionIssue: "invalid" | "unavailable" | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string, registrationKind?: RegistrationKind, providerType?: SitterClassification) => Promise<boolean>;
  handleAuthCallback: (url: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

class InvalidSessionError extends Error {}

async function getVerifiedSession(): Promise<Session | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) return null;
  const { data: identity, error: identityError } = await supabase.auth.getUser(data.session.access_token);
  if (identityError) throw identityError;
  if (!identity.user || identity.user.id !== data.session.user.id) throw new InvalidSessionError();
  return { ...data.session, user: identity.user };
}

function isRejectedSession(cause: unknown): boolean {
  if (cause instanceof InvalidSessionError) return true;
  if (!cause || typeof cause !== "object" || !("status" in cause)) return false;
  return [400, 401, 403].includes(Number(cause.status));
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isReady, setIsReady] = useState(!isBackendConfigured);
  const [error, setError] = useState<string | null>(backendConfigurationError);
  const [sessionIssue, setSessionIssue] = useState<"invalid" | "unavailable" | null>(backendConfigurationError ? "unavailable" : null);

  useEffect(() => {
    if (!isBackendConfigured) return;
    let active = true;
    const supabase = getSupabase();
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      if (active && event !== "INITIAL_SESSION") setSession(next);
    });
    const appState = Platform.OS === "web" ? null : AppState.addEventListener("change", (state) => {
      if (state === "active") supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    void getVerifiedSession().then(
      (verified) => {
        if (!active) return;
        setSession(verified);
        setSessionIssue(null);
        setIsReady(true);
      },
      (cause) => {
        if (!active) return;
        setSession(null);
        const rejected = isRejectedSession(cause);
        setSessionIssue(rejected ? "invalid" : "unavailable");
        setError(rejected
          ? "Your session expired. Please sign in again."
          : "Your session could not be verified. Check your connection and try again.");
        setIsReady(true);
        if (rejected) void supabase.auth.signOut({ scope: "local" });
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
    setSessionIssue(null);
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string, registrationKind?: RegistrationKind, providerType?: SitterClassification) => {
    if (registrationKind === "pet_sitter" && !providerType)
      throw new Error("Select an independent or organization Pet Sitter account.");
    const { data, error: signUpError } = await getSupabase().auth.signUp({
      email,
      password,
      options: { emailRedirectTo: getAuthRedirectUrl(), data: {
        full_name: name.trim(), ...(registrationKind ? { petsy_registration_kind: registrationKind } : {}),
        ...(registrationKind === "pet_sitter" ? { petsy_provider_type: providerType } : {}),
      } },
    });
    if (signUpError) {
      if (/already registered|already exists/i.test(signUpError.message))
        throw new Error("This email already belongs to a Petsy account. Sign in or contact account support; registration cannot add another role.");
      throw new Error(signUpError.message);
    }
    // Supabase may return an obfuscated user for an existing confirmed email
    // when email confirmation is enabled. It has no linked identity.
    if (data.user?.identities?.length === 0)
      throw new Error("This email already belongs to a Petsy account. Sign in or contact account support; registration cannot add another role.");
    if (data.session) setSession(data.session);
    setError(null);
    setSessionIssue(null);
    return data.session !== null;
  }, []);

  const handleAuthCallback = useCallback(async (url: string) => {
    const params = getAuthCallbackParams(url);
    if (params.error_description || params.error) {
      throw new Error(params.error_description ?? params.error);
    }
    if (params.code) {
      const { error: exchangeError } = await getSupabase().auth.exchangeCodeForSession(params.code);
      if (exchangeError) throw new Error(exchangeError.message);
    } else if (params.access_token && params.refresh_token) {
      const { error: sessionError } = await getSupabase().auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      if (sessionError) throw new Error(sessionError.message);
    } else {
      throw new Error("The confirmation link is incomplete or expired.");
    }
    const verified = await getVerifiedSession();
    if (!verified) throw new Error("The confirmation link did not create a session.");
    setSession(verified);
    setError(null);
    setSessionIssue(null);
  }, []);

  const signOut = useCallback(async () => {
    const { error: signOutError } = await getSupabase().auth.signOut();
    if (signOutError) throw new Error(signOutError.message);
    setSession(null);
    setError(null);
    setSessionIssue(null);
  }, []);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    isReady,
    error,
    sessionIssue,
    signIn,
    signUp,
    handleAuthCallback,
    signOut,
  }), [session, isReady, error, sessionIssue, signIn, signUp, handleAuthCallback, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}
