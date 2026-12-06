// Supabase client (login + database). Cloud features are only enabled when the project URL
// and anon key are provided at build time (see .env.example); otherwise the app runs in
// guest-only mode exactly as before. The SDK is loaded lazily so guest-only builds stay small.

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isCloudConfigured = Boolean(url && anonKey);

/** Sign-in options to show: any of google, github, email (comma-separated env var). */
export const AUTH_PROVIDERS = (import.meta.env.VITE_AUTH_PROVIDERS ?? 'google,github,email')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter((s) => ['google', 'github', 'email'].includes(s));

let clientPromise = null;

/** The Supabase client, or null when cloud features are not configured. */
export function getSupabase() {
  if (!isCloudConfigured) return Promise.resolve(null);
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, anonKey, {
      auth: {
        // PKCE returns ?code=… instead of #access_token=…, so it can't clash with hash routes.
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  );
  return clientPromise;
}

/** Where OAuth / magic links send the user back to (this page, without the hash route). */
export const authRedirectUrl = () => `${window.location.origin}${window.location.pathname}`;
