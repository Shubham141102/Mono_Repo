import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { emptyWorkspace, updateApproach } from '../lib/workspace.js';
import { loadAllWorkspaces, saveWorkspace, setWorkspaceNamespace } from '../lib/workspaceStore.js';
import { readSyncMeta, useCloudSync } from './useCloudSync.js';

// A tiny in-memory stand-in for the Supabase query builder (only what cloud.js uses).
const fake = vi.hoisted(() => {
  const db = {
    progress: [],
    workspaces: [],
    resources: [],
    failDeletes: false,
    noResources: false
  };
  const missingTable = () =>
    Promise.resolve({
      data: null,
      error: { code: 'PGRST205', message: "Could not find the table 'public.resources'" }
    });
  const result = (data) => Promise.resolve({ data, error: null });
  const client = {
    from(table) {
      const rows = () => db[table];
      const key = table === 'resources' ? 'id' : 'uid';
      const gone = table === 'resources' && db.noResources;
      const q = {
        select: () => q,
        order: () => q,
        range: (from, to) => (gone ? missingTable() : result(rows().slice(from, to + 1))),
        in: (col, values) => result(rows().filter((r) => values.includes(r[col]))),
        upsert: (input) => {
          if (gone) return missingTable();
          for (const row of [].concat(input)) {
            db[table] = rows()
              .filter((r) => r[key] !== row[key])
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
  fake.db.resources = [];
  fake.db.failDeletes = false;
  fake.db.noResources = false;
  setWorkspaceNamespace('u-test');
});

function setup(localProgress, localResources = {}) {
  let local = localProgress;
  let links = localResources;
  const replaceProgress = vi.fn((map) => {
    local = map;
  });
  const replaceResources = vi.fn((map) => {
    links = map;
  });
  const onWorkspacesChanged = vi.fn();
  const hook = renderHook(
    ({ resources }) =>
      useCloudSync({
        userId: 'user-1',
        ready: true,
        problems: [],
        getProgressMap: () => local,
        replaceProgress,
        onWorkspacesChanged,
        resources,
        getResourceMap: () => links,
        replaceResources
      }),
    { initialProps: { resources: links } }
  );
  const setLinks = (map) => {
    links = map;
    hook.rerender({ resources: map });
  };
  return {
    hook,
    replaceProgress,
    onWorkspacesChanged,
    getLocal: () => local,
    getLinks: () => links,
    setLinks
  };
}

const link = (id, t, title = id) => ({
  id,
  url: `https://${id}.com/`,
  title,
  category: 'platform',
  note: '',
  createdAt: t,
  t
});
const linkRow = (r) => ({
  user_id: 'user-1',
  id: r.id,
  url: r.url,
  title: r.title,
  category: r.category,
  note: r.note,
  deleted: false,
  created_at: iso(r.createdAt),
  updated_at: iso(r.t)
});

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

  it('syncs saved links both ways, deletions included', async () => {
    fake.db.resources = [linkRow(link('phone', 300, 'From phone')), linkRow(link('shared', 100))];
    const { hook, getLinks, setLinks } = setup(
      {},
      { laptop: link('laptop', 200), shared: link('shared', 400, 'Renamed on laptop') }
    );

    await waitFor(() => expect(hook.result.current.status).toBe('synced'));
    expect(Object.keys(getLinks()).sort()).toEqual(['laptop', 'phone', 'shared']);
    expect(getLinks().phone.title).toBe('From phone');
    expect(fake.db.resources.find((r) => r.id === 'shared').title).toBe('Renamed on laptop');
    expect(fake.db.resources.some((r) => r.id === 'laptop')).toBe(true);

    // A deletion here uploads shortly after.
    const next = { ...getLinks() };
    next.laptop = { ...next.laptop, deleted: true, url: '', title: '', t: Date.now() };
    act(() => setLinks(next));
    await waitFor(
      () => expect(fake.db.resources.find((r) => r.id === 'laptop').deleted).toBe(true),
      { timeout: 3000 }
    );
    setWorkspaceNamespace(null);
  });

  it('keeps syncing everything else when the resources table does not exist yet', async () => {
    fake.db.noResources = true;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fake.db.progress = [{ uid: 'b', done: true, notes: '', updated_at: iso(300) }];
    const { hook, getLocal } = setup({}, { laptop: link('laptop', 200) });

    await waitFor(() => expect(hook.result.current.status).toBe('synced'));
    expect(getLocal().b.done).toBe(true);
    expect(warn).toHaveBeenCalled();
    await act(async () => expect(await hook.result.current.flushAll()).toBe(true));
    warn.mockRestore();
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
