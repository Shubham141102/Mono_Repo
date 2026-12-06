import { useCallback, useEffect, useState } from 'react';
import { authRedirectUrl, getSupabase, isCloudConfigured } from '../lib/supabaseClient.js';

/**
 * Current Supabase session. `ready` is false until the stored session has been checked,
 * so the app doesn't briefly show guest data to a signed-in user.
 */
export function useAuth() {
  const [state, setState] = useState({ ready: !isCloudConfigured, user: null });

  useEffect(() => {
    if (!isCloudConfigured) return undefined;
    let cancelled = false;
    let unsubscribe = null;
    const setUser = (user) => {
      if (cancelled) return;
      setState((prev) =>
        prev.ready && prev.user?.id === user?.id && prev.user ? prev : { ready: true, user }
      );
    };
    getSupabase()
      .then((sb) => {
        if (cancelled) return;
        sb.auth
          .getSession()
          .then(({ data }) => setUser(data.session?.user ?? null))
          .catch(() => setUser(null));
        const { data } = sb.auth.onAuthStateChange((_event, session) =>
          setUser(session?.user ?? null)
        );
        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch((e) => {
        console.error('Could not start sign-in:', e);
        setUser(null);
      });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  /** Google / GitHub sign-in (redirects away and back). */
  const signInWithProvider = useCallback(async (provider) => {
    const sb = await getSupabase();
    const { error } = await sb.auth.signInWithOAuth({
      provider,
      options: { redirectTo: authRedirectUrl() }
    });
    return { error };
  }, []);

  /** Email magic link: the user clicks the link in their inbox to sign in. */
  const signInWithEmail = useCallback(async (email) => {
    const sb = await getSupabase();
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: authRedirectUrl() }
    });
    return { error };
  }, []);

  const signOut = useCallback(async () => {
    const sb = await getSupabase();
    await sb?.auth.signOut();
  }, []);

  return { ...state, enabled: isCloudConfigured, signInWithProvider, signInWithEmail, signOut };
}

/** Friendly display info for a Supabase user. */
export function describeUser(user) {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  const name = meta.full_name || meta.name || meta.user_name || user.email || 'Signed in';
  return {
    name,
    email: user.email ?? '',
    avatarUrl: meta.avatar_url || meta.picture || null,
    initial: name.trim().charAt(0).toUpperCase() || '?'
  };
}
