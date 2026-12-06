import { describe, expect, it } from 'vitest';
import { emptyWorkspace, updateApproach } from './workspace.js';
import {
  clearAllWorkspaces,
  importWorkspaces,
  isWorkspaceStorageAvailable,
  loadAllWorkspaces,
  loadWorkspace,
  saveWorkspace,
  setWorkspaceNamespace,
  setWorkspaceSink
} from './workspaceStore.js';

const written = (idea) => updateApproach(emptyWorkspace(), 'optimal', 'idea', idea);

describe('workspace store (IndexedDB)', () => {
  it('is available in the test environment', () => {
    expect(isWorkspaceStorageAvailable()).toBe(true);
  });

  it('returns an empty workspace for unknown problems', async () => {
    expect(await loadWorkspace('nope')).toEqual(emptyWorkspace());
  });

  it('round-trips a workspace', async () => {
    await saveWorkspace('a2z-1', written('merge halves'));
    expect((await loadWorkspace('a2z-1')).approaches.optimal.idea).toBe('merge halves');
  });

  it('deletes a workspace that becomes empty instead of storing blanks', async () => {
    await saveWorkspace('a2z-1', written('x'));
    await saveWorkspace('a2z-1', emptyWorkspace());
    expect(await loadAllWorkspaces()).toEqual({});
  });

  it('imports only non-empty, normalised workspaces and can clear everything', async () => {
    const count = await importWorkspaces({
      'a2z-1': written('kept'),
      'a2z-2': emptyWorkspace(),
      'a2z-3': { approaches: { brute: { code: 'for…', lang: 'rust' } } }
    });
    expect(count).toBe(2);
    const all = await loadAllWorkspaces();
    expect(Object.keys(all).sort()).toEqual(['a2z-1', 'a2z-3']);
    expect(all['a2z-3'].approaches.brute.lang).toBe('cpp');

    await clearAllWorkspaces();
    expect(await loadAllWorkspaces()).toEqual({});
  });

  it('ignores invalid import payloads', async () => {
    expect(await importWorkspaces(null)).toBe(0);
    expect(await importWorkspaces([1, 2])).toBe(0);
  });
});

describe('accounts and sync hooks', () => {
  it('keeps each account in its own database, separate from the guest', async () => {
    await saveWorkspace('p1', written('guest idea'));
    setWorkspaceNamespace('u-alice');
    expect(await loadAllWorkspaces()).toEqual({});
    await saveWorkspace('p1', written('alice idea'));
    expect((await loadWorkspace('p1')).approaches.optimal.idea).toBe('alice idea');
    setWorkspaceNamespace(null);
    expect((await loadWorkspace('p1')).approaches.optimal.idea).toBe('guest idea');
    expect((await loadAllWorkspaces('u-alice')).p1.approaches.optimal.idea).toBe('alice idea');
    setWorkspaceNamespace('u-alice');
    await clearAllWorkspaces();
    setWorkspaceNamespace(null);
  });

  it('reports saves and deletes to the sync hook unless silent', async () => {
    const calls = [];
    setWorkspaceSink((uid, ws) => calls.push([uid, ws ? 'saved' : 'deleted']));
    await saveWorkspace('p2', written('x'));
    await saveWorkspace('p2', emptyWorkspace());
    await saveWorkspace('p3', written('y'), { silent: true });
    await importWorkspaces({ p4: written('z') }, { silent: true });
    setWorkspaceSink(null);
    expect(calls).toEqual([
      ['p2', 'saved'],
      ['p2', 'deleted']
    ]);
  });
});
