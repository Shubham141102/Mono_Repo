import { Cloud, CloudAlert, CloudOff, Loader2, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { describeUser } from '../../hooks/useAuth.js';

function timeAgo(ms) {
  if (!ms) return '';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return `${h} h ago`;
}

const STATUS = {
  syncing: { Icon: Loader2, text: 'Syncing…', tone: 'text-muted', spin: true },
  synced: { Icon: Cloud, text: 'Synced', tone: 'text-done' },
  offline: { Icon: CloudOff, text: 'Offline — saved on this device', tone: 'text-medium' },
  error: { Icon: CloudAlert, text: 'Sync problem — will retry', tone: 'text-hard' }
};

/** Sidebar account block: sign-in prompt for guests; name, sync status and sign-out for users. */
export default function AccountPanel({
  user,
  status,
  lastSyncedAt,
  onSignIn,
  onSignOut,
  onSyncNow
}) {
  if (!user) {
    return (
      <div className="rounded-xl border border-line bg-inset p-3">
        <p className="text-[13px] font-semibold text-strong">Save your progress</p>
        <p className="mt-0.5 text-xs text-muted">
          Sign in to keep your work safe and use it on any device.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-2.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 text-[13px] font-semibold text-white transition-colors hover:bg-indigo-500"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in
        </button>
      </div>
    );
  }

  const info = describeUser(user);
  const s = STATUS[status] ?? STATUS.synced;
  const when = status === 'synced' && lastSyncedAt ? ` · ${timeAgo(lastSyncedAt)}` : '';

  return (
    <div className="rounded-xl border border-line bg-inset p-3">
      <div className="flex items-center gap-2.5">
        {info.avatarUrl ? (
          <img
            src={info.avatarUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="h-8 w-8 flex-shrink-0 rounded-full"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white"
          >
            {info.initial}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-strong" title={info.name}>
            {info.name}
          </p>
          {info.email && info.email !== info.name && (
            <p className="truncate text-xs text-muted" title={info.email}>
              {info.email}
            </p>
          )}
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span role="status" className={`flex min-w-0 items-center gap-1.5 text-xs ${s.tone}`}>
          <s.Icon
            className={`h-3.5 w-3.5 flex-shrink-0 ${s.spin ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="truncate">
            {s.text}
            {when}
          </span>
        </span>
        <div className="flex flex-shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onSyncNow}
            disabled={status === 'syncing'}
            aria-label="Sync now"
            title="Sync now"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface hover:text-strong disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface hover:text-hard"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
