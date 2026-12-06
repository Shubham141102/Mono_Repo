import { useState } from 'react';
import { Github, Loader2, Mail, X } from 'lucide-react';
import Modal from '../Modal.jsx';
import { AUTH_PROVIDERS } from '../../lib/supabaseClient.js';

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

const PROVIDER_BUTTON =
  'flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-surface text-sm font-semibold text-strong transition-colors hover:bg-inset disabled:opacity-60';

/** Sign-in options: Google, GitHub and/or an email magic link. */
export default function AuthDialog({ onClose, signInWithProvider, signInWithEmail }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');

  const withProvider = async (provider) => {
    setBusy(provider);
    setError('');
    const { error: err } = await signInWithProvider(provider);
    // On success the browser leaves for the provider's page, so only errors land here.
    if (err) {
      setError(err.message || 'Could not start sign-in. Please try again.');
      setBusy(null);
    }
  };

  const withEmail = async (e) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    setBusy('email');
    setError('');
    const { error: err } = await signInWithEmail(address);
    setBusy(null);
    if (err) setError(err.message || 'Could not send the email. Please try again.');
    else setSentTo(address);
  };

  const showGoogle = AUTH_PROVIDERS.includes('google');
  const showGithub = AUTH_PROVIDERS.includes('github');
  const showEmail = AUTH_PROVIDERS.includes('email');

  return (
    <Modal onClose={onClose} label="Sign in">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-strong">Sign in</h2>
          <p className="text-sm text-muted">
            Your progress, notes, sketches and solutions are saved to your account and available on
            any device.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-lg p-1 text-muted hover:text-strong"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {sentTo ? (
        <div
          role="status"
          className="rounded-lg border border-done/40 bg-done/10 p-4 text-sm text-fg"
        >
          <p className="font-semibold text-strong">Check your inbox</p>
          <p className="mt-1">
            We sent a sign-in link to <b>{sentTo}</b>. Open it on this device to finish signing in.
            You can close this window.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {showGoogle && (
            <button
              type="button"
              onClick={() => withProvider('google')}
              disabled={Boolean(busy)}
              className={PROVIDER_BUTTON}
            >
              {busy === 'google' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <GoogleMark />
              )}
              Continue with Google
            </button>
          )}
          {showGithub && (
            <button
              type="button"
              onClick={() => withProvider('github')}
              disabled={Boolean(busy)}
              className={PROVIDER_BUTTON}
            >
              {busy === 'github' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Github className="h-4 w-4" aria-hidden="true" />
              )}
              Continue with GitHub
            </button>
          )}

          {showEmail && (
            <>
              {(showGoogle || showGithub) && (
                <div className="flex items-center gap-3 text-xs text-muted" aria-hidden="true">
                  <span className="h-px flex-1 bg-line" />
                  or
                  <span className="h-px flex-1 bg-line" />
                </div>
              )}
              <form onSubmit={withEmail} className="space-y-2">
                <label htmlFor="auth-email" className="text-xs font-semibold text-muted">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-muted focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={Boolean(busy)}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
                >
                  {busy === 'email' ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  )}
                  Email me a sign-in link
                </button>
              </form>
            </>
          )}

          {error && (
            <p role="alert" className="text-sm text-hard">
              {error}
            </p>
          )}
        </div>
      )}

      <p className="text-xs text-muted">
        Not signing in? Everything keeps working and stays saved in this browser only.
      </p>
    </Modal>
  );
}
