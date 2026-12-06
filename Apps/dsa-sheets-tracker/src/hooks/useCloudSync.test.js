import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { emptyWorkspace, updateApproach } from '../lib/workspace.js';
import { loadAllWorkspaces, saveWorkspace, setWorkspaceNamespace } from '../lib/workspaceStore.js';
import { readSyncMeta, useCloudSync } from './useCloudSync.js';

// A tiny in-memory stand-in for the Supabase query builder (only what cloud.js uses).
const fake = vi.hoisted(() => {
  const db = { progress: [], workspaces: [], failDeletes: false };
  const result = (data) => Promise.resolve({ data, error: null });
  const client = {
    from(table) {
      const rows = () => db[table];
      const q = {
        select: () => q,
        order: () => q,
        range: (from, to) => result(rows().slice(from, to + 1)),
        in: (col, values) => result(rows().filter((r) => values.includes(r[col]))),
        upsert: (input) => {
          for (const row of [].concat(input)) {
            db[table] = rows()
              .filter((r) => r.uid !== row.uid)
              .concat(row);
          }
          return result(null);
        },
        delete: () => ({
          eq: (col, value) => {
            if (db.failDeletes) return Promise.resolve({ data: null, error: new Error('offline') });
            db[table] = rows().filter((r) => r[col] !== value);
            return result(null);
          }
        })
      };
      return q;
    }
  };
  return { db, client };
});

vi.mock('../lib/supabaseClient.js', () => ({
  isCloudConfigured: true,
  AUTH_PROVIDERS: ['email'],
  authRedirectUrl: () => 'http://localhost/',
  getSupabase: () => Promise.resolve(fake.client)
}));

const iso = (ms) => new Date(ms).toISOString();
const written = (idea, ms) => ({
  ...updateApproach(emptyWorkspace(), 'optimal', 'idea', idea),
  updatedAt: iso(ms)
});

beforeEach(() => {
  fake.db.progress = [];
  fake.db.workspaces = [];
  fake.db.failDeletes = false;
  setWorkspaceNamespace('u-test');
});

function setup(localProgress) {
  let local = localProgress;
  const replaceProgress = vi.fn((map) => {
    local = map;
  });
  const onWorkspacesChanged = vi.fn();
  const hook = renderHook(() =>
    useCloudSync({
      userId: 'user-1',
      ready: true,
      problems: [],
      getProgressMap: () => local,
      replaceProgress,
      onWorkspacesChanged
    })
  );
  return { hook, replaceProgress, onWorkspacesChanged, getLocal: () => local };
}

describe('useCloudSync', () => {
  it('merges progress both ways: newer changes win on each side', async () => {
    fake.db.progress = [
      { uid: 'b', done: true, notes: 'from phone', updated_at: iso(300) },
      { uid: 'a', done: false, notes: '', updated_at: iso(100) }
    ];
    const { hook, getLocal } = setup({ a: { done: true, notes: '', t: 200 } });

    await waitFor(() => expect(hook.result.current.status).toBe('synced'));
    expect(getLocal()).toMatchObject({
      a: { done: true },
      b: { done: true, notes: 'from phone' }
    });
    const remoteA = fake.db.progress.find((r) => r.uid === 'a');
    expect(remoteA).toMatchObject({ done: true, user_id: 'user-1' });
    setWorkspaceNamespace(null);
  });

  it('uploads local workspaces and downloads ones made on another device', async () => {
    await saveWorkspace('local-ws', written('from laptop', 500), { silent: true });
    fake.db.workspaces = [
      { uid: 'remote-ws', data: written('from phone', 600), updated_at: iso(600) }
    ];
    const { hook, onWorkspacesChanged } = setup({});

    await waitFor(() => expect(hook.result.current.status).toBe('synced'));
    expect(fake.db.workspaces.map((r) => r.uid).sort()).toEqual(['local-ws', 'remote-ws']);
    const local = await loadAllWorkspaces();
    expect(local['remote-ws'].approaches.optimal.idea).toBe('from phone');
    expect(onWorkspacesChanged).toHaveBeenCalled();
    setWorkspaceNamespace(null);
  });

  it('uploads workspace edits shortly after they are saved', async () => {
    const { hook } = setup({});
    await waitFor(() => expect(hook.result.current.status).toBe('synced'));

    await act(() => saveWorkspace('new-ws', written('typed now', Date.now())));
    await waitFor(() => expect(fake.db.workspaces.some((r) => r.uid === 'new-ws')).toBe(true), {
      timeout: 3000
    });
    setWorkspaceNamespace(null);
  });

  it('remembers deletions that fail (offline) and retries them on the next sync', async () => {
    fake.db.workspaces = [{ uid: 'doomed', data: written('x', 100), updated_at: iso(100) }];
    const { hook } = setup({});
    await waitFor(() => expect(hook.result.current.status).toBe('synced'));

    fake.db.failDeletes = true;
    await act(() => saveWorkspace('doomed', emptyWorkspace()));
    await waitFor(() => expect(readSyncMeta('user-1').pendingDeletes).toEqual(['doomed']), {
      timeout: 3000
    });

    fake.db.failDeletes = false;
    await act(() => hook.result.current.syncNow());
    expect(fake.db.workspaces.some((r) => r.uid === 'doomed')).toBe(false);
    expect(readSyncMeta('user-1').pendingDeletes).toEqual([]);
    setWorkspaceNamespace(null);
  });
});
