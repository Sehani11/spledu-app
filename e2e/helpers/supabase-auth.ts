import { createServerClient } from "@supabase/ssr";

/**
 * Signs a user in against the real Supabase project and returns the auth cookies
 * exactly as `@supabase/ssr` would set them on a server response. We let the
 * library produce the cookies (name, chunking, encoding) instead of hand-rolling
 * them, so they stay byte-for-byte compatible with what the app's middleware and
 * server client expect — no login form, no reCAPTCHA.
 */
export interface InjectedCookie {
  name: string;
  value: string;
}

export async function getSessionCookies(
  email: string,
  password: string
): Promise<InjectedCookie[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY must be set (loaded from .env) to mint E2E sessions."
    );
  }

  // In-memory cookie jar the SSR client reads from / writes to.
  const jar = new Map<string, string>();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return Array.from(jar, ([name, value]) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) jar.set(name, value);
      },
    },
  });

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(`Supabase sign-in failed for ${email}: ${error.message}`);
  }

  return Array.from(jar, ([name, value]) => ({ name, value }));
}
