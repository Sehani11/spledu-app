"use client";

import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { queryClient } from "@/lib/query-client";
import type { UserRole } from "@/types";
import {
  DB_ROLE_TO_UI_ROLE,
  DB_ROLES,
  roleHasPermission,
  type DbRole,
  type Permission,
} from "@/lib/constants/permissions";

export interface AppSession {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    dbRole: DbRole;
    avatar: string;
  };
}

export interface SignInResult {
  session: AppSession | null;
  emailVerified: boolean;
  error?: "invalid_credentials" | "email_not_verified" | "account_deactivated";
}

interface AuthContextType {
  session: AppSession | null;
  status: "loading" | "authenticated" | "unauthenticated";
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  hasPermission: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  status: "loading",
  signIn: async () => ({ session: null, emailVerified: false, error: "invalid_credentials" as const }),
  signOut: async () => {},
  hasPermission: () => false,
});

const VALID_DB_ROLES = new Set<string>(Object.values(DB_ROLES));

function mapSupabaseUser(user: SupabaseUser): AppSession {
  const metadata = user.user_metadata || {};
  const rawRole = (metadata.role || "LEARNER").toUpperCase();
  const dbRole: DbRole = VALID_DB_ROLES.has(rawRole)
    ? (rawRole as DbRole)
    : DB_ROLES.LEARNER;

  if (!VALID_DB_ROLES.has(rawRole)) {
    console.warn(`[Auth] Unknown role "${metadata.role}" for user ${user.id}, defaulting to LEARNER`);
  }

  const role = (DB_ROLE_TO_UI_ROLE[dbRole] ?? "learner") as UserRole;

  return {
    user: {
      id: user.id,
      name: metadata.full_name || user.email?.split("@")[0] || "User",
      email: user.email || "",
      role,
      dbRole,
      avatar: metadata.avatar_url || "",
    },
  };
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<AppSession | null>(null);
  const [status, setStatus] = useState<
    "loading" | "authenticated" | "unauthenticated"
  >("loading");
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (user) {
        // Verify the account is still active in our DB before restoring session
        const meRes = await fetch("/api/v1/users/me");
        if (meRes.status === 401) {
          await supabase.auth.signOut();
          setSession(null);
          setStatus("unauthenticated");
          return;
        }
        setSession(mapSupabaseUser(user));
        setStatus("authenticated");
      } else {
        setStatus("unauthenticated");
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, supabaseSession) => {
      if (event === "SIGNED_OUT") {
        queryClient.clear();
        setSession(null);
        setStatus("unauthenticated");
      } else if (supabaseSession?.user) {
        setSession(mapSupabaseUser(supabaseSession.user));
        setStatus("authenticated");
      } else {
        setSession(null);
        setStatus("unauthenticated");
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  const handleSignIn = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      // Clear any cached data from a previous session before loading new user's data
      queryClient.clear();

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error || !data.user)
        return { session: null, emailVerified: false, error: "invalid_credentials" };

      // Check if email is verified
      const emailVerified = !!data.user.email_confirmed_at;
      if (!emailVerified) {
        await supabase.auth.signOut();
        return { session: null, emailVerified: false, error: "email_not_verified" };
      }

      // Check if the account is active in our DB (deactivated = deletedAt is set)
      const meRes = await fetch("/api/v1/users/me");
      if (meRes.status === 401) {
        await supabase.auth.signOut();
        return { session: null, emailVerified: true, error: "account_deactivated" };
      }

      const appSession = mapSupabaseUser(data.user);
      setSession(appSession);
      setStatus("authenticated");
      return { session: appSession, emailVerified: true };
    },
    [supabase]
  );

  const handleSignOut = useCallback(async () => {
    await supabase.auth.signOut();
    // queryClient.clear() is called via the SIGNED_OUT event in onAuthStateChange
  }, [supabase]);

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (!session) return false;
      return roleHasPermission(session.user.dbRole, permission);
    },
    [session]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        status,
        signIn: handleSignIn,
        signOut: handleSignOut,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useSession = () => useContext(AuthContext);

export const useRequireAuth = (allowedRoles?: UserRole[]) => {
  const { session, status } = useSession();

  const isAuthorized =
    status === "authenticated" &&
    session !== null &&
    (!allowedRoles || allowedRoles.includes(session.user.role));

  const roleDashboard =
    session?.user.role === "admin"
      ? "/admin"
      : session?.user.role === "tutor"
      ? "/tutor/dashboard"
      : "/dashboard";

  return { session, status, isAuthorized, roleDashboard };
};
