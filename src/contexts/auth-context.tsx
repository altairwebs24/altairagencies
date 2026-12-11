import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

type AuthContextValue = {
  user: User | null;
  role: AppRole | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<AppRole | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshRole = useCallback(async (): Promise<AppRole | null> => {
    const { data: currentUserData } = await supabase.auth.getUser();
    const currentUser = currentUserData.user;
    if (!currentUser) {
      setRole(null);
      return null;
    }

    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", currentUser.id);
    if (error) {
      setRole(null);
      return null;
    }

    const roles = data?.map((row) => row.role) ?? [];
    const currentRole = roles.includes("admin") ? "admin" : roles.includes("partner") ? "partner" : null;
    setRole(currentRole);
    return currentRole;
  }, []);

  useEffect(() => {
    let active = true;

    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      setUser(error ? null : data.user);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setUser(session?.user ?? null);
      setRole(null);
      setLoading(false);
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient, router]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setRole(null);
      return () => {
        active = false;
      };
    }

    void supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setRole(null);
          return;
        }
        const roles = data?.map((row) => row.role) ?? [];
        setRole(roles.includes("admin") ? "admin" : roles.includes("partner") ? "partner" : null);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error("We could not sign you out. Please try again.");
    setUser(null);
    setRole(null);
    await router.navigate({ to: "/auth", replace: true });
  }, [queryClient, router]);

  const value = useMemo(
    () => ({ user, role, loading, signOut, refreshRole }),
    [user, role, loading, signOut, refreshRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider.");
  return value;
}