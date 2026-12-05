import { createClient } from "@supabase/supabase-js";

/** Verify credentials without replacing the application's signed-in account. */
export async function verifyAccountPassword(email: string, password: string, expectedId: string) {
  const checker = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "cv-password-check-" + crypto.randomUUID() },
  });
  try {
    const { data, error } = await checker.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user?.id !== expectedId) throw Error("Account verification failed");
  } finally {
    // This revokes only the temporary verification session, never the main session.
    await checker.auth.signOut({ scope: "local" }).catch(() => undefined);
  }
}
