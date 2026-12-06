import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AuthDialog from './AuthDialog.jsx';
import AccountPanel from './AccountPanel.jsx';

vi.mock('../../lib/supabaseClient.js', () => ({
  AUTH_PROVIDERS: ['google', 'github', 'email'],
  isCloudConfigured: true,
  authRedirectUrl: () => 'http://localhost/',
  getSupabase: () => Promise.resolve(null)
}));

describe('AuthDialog', () => {
  it('offers Google, GitHub and an email magic link', () => {
    render(
      <AuthDialog onClose={() => {}} signInWithProvider={vi.fn()} signInWithEmail={vi.fn()} />
    );
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue with GitHub' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('starts provider sign-in and shows errors', async () => {
    const signInWithProvider = vi
      .fn()
      .mockResolvedValue({ error: { message: 'Provider disabled' } });
    render(
      <AuthDialog
        onClose={() => {}}
        signInWithProvider={signInWithProvider}
        signInWithEmail={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Continue with GitHub' }));
    expect(signInWithProvider).toHaveBeenCalledWith('github');
    expect(await screen.findByRole('alert')).toHaveTextContent('Provider disabled');
  });

  it('sends a magic link and asks the user to check their inbox', async () => {
    const signInWithEmail = vi.fn().mockResolvedValue({ error: null });
    render(
      <AuthDialog
        onClose={() => {}}
        signInWithProvider={vi.fn()}
        signInWithEmail={signInWithEmail}
      />
    );
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' me@example.com ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() => expect(signInWithEmail).toHaveBeenCalledWith('me@example.com'));
    expect(await screen.findByText('Check your inbox')).toBeInTheDocument();
  });
});

describe('AccountPanel', () => {
  it('invites guests to sign in', () => {
    const onSignIn = vi.fn();
    render(<AccountPanel user={null} status="off" onSignIn={onSignIn} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(onSignIn).toHaveBeenCalled();
  });

  it('shows the signed-in user, sync status, and sync / sign-out actions', () => {
    const onSignOut = vi.fn();
    const onSyncNow = vi.fn();
    render(
      <AccountPanel
        user={{ id: 'u1', email: 'asha@example.com', user_metadata: { full_name: 'Asha Rao' } }}
        status="offline"
        lastSyncedAt={null}
        onSignOut={onSignOut}
        onSyncNow={onSyncNow}
      />
    );
    expect(screen.getByText('Asha Rao')).toBeInTheDocument();
    expect(screen.getByText('asha@example.com')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Offline');
    fireEvent.click(screen.getByLabelText('Sync now'));
    fireEvent.click(screen.getByLabelText('Sign out'));
    expect(onSyncNow).toHaveBeenCalled();
    expect(onSignOut).toHaveBeenCalled();
  });
});
